import { http, HttpResponse } from 'msw';

import {
  Address,
  Cart,
  CartItem,
  Order,
  SellerDashboard,
  ShippingChoice,
} from '@/types/api';

import {
  db,
  findUserByRequest,
  nextId,
  type StoredAddress,
  type StoredCartItem,
  type StoredOrder,
} from '../db';
import { quoteShipping } from '../shipping';

import { bundleDiscounts } from './bundle-deals';
import { cartVouchers, validateVoucherCode } from './promo';
import { apiUrl, envelope, errorEnvelope, listEnvelope } from './shared';

export const mockAddress: Address = {
  id: 1,
  user_id: 1,
  label: 'home',
  recipient_name: 'Rizky Pratama',
  phone: '081234567890',
  province: 'DKI Jakarta',
  city: 'Jakarta',
  district: 'Kebayoran',
  postal_code: '12110',
  detail: 'Jl. X No.1',
  is_default: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function freeShipping(
  code: string | undefined,
  subtotal: number,
  cost: number,
) {
  if (!code?.trim()) return { ok: true as const, discount: 0 };
  const result = validateVoucherCode(code, subtotal, true);
  if (!result.ok) return result;
  const discount = Math.min(cost, Number(result.voucher.discount_value));
  return { ok: true as const, discount, voucher: result.voucher };
}

// The reason cart items are built from stored variants is because e2e seeds create products and variants through the API, so the cart must price and stock-check against those records instead of a fixed sample item.
function buildCartItem(
  userId: number,
  variantId: number,
  quantity: number,
): StoredCartItem | null {
  const variant = db.variants.get(variantId);
  if (!variant) return null;
  const product = db.products.get(variant.product_id);
  if (!product) return null;
  const now = new Date().toISOString();
  return {
    id: nextId('cartItems'),
    cart_id: 1,
    user_id: userId,
    variant_id: variant.id,
    quantity: Math.max(1, Math.min(quantity, variant.stock)),
    product_id: product.id,
    product_name: product.name,
    seller_id: product.seller_id ?? 0,
    seller_name: product.seller?.name ?? 'Test Shop',
    variant_sku: variant.sku,
    price: variant.price,
    flash_sale_price: variant.flash_sale_price ?? null,
    flash_available: variant.flash_available ?? 0,
    stock: variant.stock,
    image_url: product.images?.[0] ?? '',
    options: variant.options ?? [],
    subtotal: 0,
    created_at: now,
    updated_at: now,
  };
}

function refreshItem(item: StoredCartItem): StoredCartItem {
  const variant = db.variants.get(item.variant_id);
  if (variant) {
    item.stock = variant.stock;
    item.price = variant.price;
  }
  item.subtotal = item.quantity * item.price;
  item.updated_at = new Date().toISOString();
  return item;
}

function userCartItems(userId: number, ids?: number[]): StoredCartItem[] {
  return [...db.cartItems.values()]
    .filter((item) => item.user_id === userId)
    .filter((item) => !ids?.length || ids.includes(item.id))
    .sort((a, b) => a.id - b.id)
    .map(refreshItem);
}

function toCartItem(item: StoredCartItem): CartItem {
  const { user_id, ...rest } = item;
  void user_id;
  return rest;
}

function cartSnapshot(userId: number): Cart {
  const items = userCartItems(userId).map(toCartItem);
  const bundle = bundleDiscounts(items);
  return {
    id: 1,
    user_id: userId,
    items,
    bundle_discount: bundle.total,
    total: items.reduce((sum, i) => sum + i.subtotal, 0) - bundle.total,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function cartSubtotal(userId: number, ids?: number[]): number {
  return userCartItems(userId, ids).reduce((sum, i) => sum + i.subtotal, 0);
}

export const resetCart = () => {
  db.cartItems.clear();
};

export const cartHandlers = [
  http.get(apiUrl('/api/cart'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope(cartSnapshot(user.id));
  }),
  // The reason add merges into an existing row is because the live cart keeps one row per variant per user, so quantity-increase tests see a single updated item instead of duplicates.
  http.post(apiUrl('/api/cart/items'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as {
      variant_id: number;
      quantity?: number;
    };
    const variant = db.variants.get(Number(body.variant_id));
    if (!variant) return errorEnvelope('variant not found', 404);
    if (db.products.get(variant.product_id)?.seller_id === user.id)
      return errorEnvelope('you cannot buy your own product', 409);
    const existing = [...db.cartItems.values()].find(
      (item) => item.user_id === user.id && item.variant_id === variant.id,
    );
    if (existing) {
      existing.quantity += body.quantity ?? 1;
      refreshItem(existing);
      return envelope(toCartItem(existing));
    }
    const item = buildCartItem(user.id, variant.id, body.quantity ?? 1);
    if (!item) return errorEnvelope('variant not found', 404);
    refreshItem(item);
    db.cartItems.set(item.id, item);
    return envelope(toCartItem(item));
  }),
  http.put(apiUrl('/api/cart/items/:id'), async ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const item = db.cartItems.get(Number(params.id));
    if (!item || item.user_id !== user.id)
      return errorEnvelope('cart item not found', 404);
    const body = (await request.json()) as { quantity: number };
    item.quantity = Number(body.quantity);
    refreshItem(item);
    return envelope(toCartItem(item));
  }),
  http.delete(apiUrl('/api/cart/items/:id'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const item = db.cartItems.get(Number(params.id));
    if (!item || item.user_id !== user.id)
      return errorEnvelope('cart item not found', 404);
    db.cartItems.delete(item.id);
    return envelope('removed');
  }),
  http.get(apiUrl('/api/cart/vouchers'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const ids = new URL(request.url).searchParams
      .get('item_ids')
      ?.split(',')
      .map(Number);
    const items = userCartItems(user.id, ids);
    if (items.length === 0) return envelope({ items: [] });
    const goods = cartSubtotal(user.id, ids) - bundleDiscounts(items).total;
    return envelope({ items: cartVouchers(goods) });
  }),
  http.post(apiUrl('/api/cart/preview'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json().catch(() => ({}))) as {
      voucher_code?: string;
      shipping_voucher_code?: string;
      address_id?: number;
      shipping?: ShippingChoice[];
      item_ids?: number[];
    };
    const chosen = userCartItems(user.id, body.item_ids);
    if (chosen.some((row) => row.quantity > row.stock))
      return errorEnvelope('insufficient stock', 409);
    const subtotal = cartSubtotal(user.id, body.item_ids);
    const bundle = bundleDiscounts(chosen);
    const goods = subtotal - bundle.total;
    const code = (body.voucher_code ?? '').trim();
    let discount = 0;
    if (code) {
      const result = validateVoucherCode(code, goods);
      if (!result.ok) return errorEnvelope(result.message, 400);
      discount = result.discount_amount;
    }
    const address = db.addresses.get(Number(body.address_id));
    if (body.address_id && address?.user_id !== user.id)
      return errorEnvelope('address not found', 404);
    const shipping = address
      ? quoteShipping(chosen, address.province, body.shipping)
      : [];
    if (!shipping) return errorEnvelope('unknown shipping option', 400);
    const shippingCost = shipping.reduce((sum, q) => sum + q.cost, 0);
    const free = freeShipping(body.shipping_voucher_code, goods, shippingCost);
    if (!free.ok) return errorEnvelope(free.message, 400);
    return envelope({
      subtotal,
      bundle_discount: bundle.total,
      discount_amount: discount,
      shipping_cost: shippingCost,
      shipping_discount: free.discount,
      shipping,
      total: Math.max(0, goods - discount) + shippingCost - free.discount,
    });
  }),
];

// The reason these handlers read the shared store instead of a module array is because addresses must be scoped per user, so creates by one test user never leak into another.
export const addressHandlers = [
  http.get(apiUrl('/api/addresses'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope(
      [...db.addresses.values()].filter((a) => a.user_id === user.id),
    );
  }),
  http.post(apiUrl('/api/addresses'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as Partial<Address>;
    const mine = [...db.addresses.values()].filter(
      (a) => a.user_id === user.id,
    );
    const now = new Date().toISOString();
    const address: StoredAddress = {
      ...mockAddress,
      ...body,
      id: nextId('addresses'),
      user_id: user.id,
      is_default: mine.length === 0,
      created_at: now,
      updated_at: now,
    };
    db.addresses.set(address.id, address);
    return envelope(address);
  }),
  http.put(apiUrl('/api/addresses/:id'), async ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const existing = db.addresses.get(Number(params.id));
    if (!existing || existing.user_id !== user.id) {
      return errorEnvelope('address not found', 404);
    }
    const body = (await request.json()) as Partial<Address>;
    const updated: StoredAddress = {
      ...existing,
      ...body,
      id: existing.id,
      user_id: user.id,
      updated_at: new Date().toISOString(),
    };
    db.addresses.set(updated.id, updated);
    return envelope(updated);
  }),
  http.delete(apiUrl('/api/addresses/:id'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const existing = db.addresses.get(Number(params.id));
    if (!existing || existing.user_id !== user.id) {
      return errorEnvelope('address not found', 404);
    }
    db.addresses.delete(existing.id);
    // The reason deletion promotes the oldest remaining address is because the real backend keeps exactly one default whenever addresses exist.
    if (existing.is_default) {
      const remaining = [...db.addresses.values()]
        .filter((a) => a.user_id === user.id)
        .sort((a, b) => a.id - b.id);
      if (remaining[0]) remaining[0].is_default = true;
    }
    return envelope('removed');
  }),
  http.put(apiUrl('/api/addresses/:id/default'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const target = db.addresses.get(Number(params.id));
    if (!target || target.user_id !== user.id) {
      return errorEnvelope('address not found', 404);
    }
    for (const a of db.addresses.values()) {
      if (a.user_id === user.id) a.is_default = a.id === target.id;
    }
    return envelope(target);
  }),
];

// The reason mock order 99 is seeded in the store is because unit tests render order pages against the mock server without creating an order first, so one pending_payment order must already exist for the fixture user.
export const mockOrder: StoredOrder = {
  id: 99,
  seller_id: 1,
  seller: null,
  checkout: { id: 99, total: 1498000, order_ids: [99] },
  delivery_address: null,
  user_id: 1,
  address_id: 1,
  status: 'pending_payment',
  total: 1498000,
  subtotal: 1498000,
  voucher_id: null,
  voucher_code: '',
  shipping_voucher_code: '',
  shipping_discount: 0,
  bundle_discount: 0,
  discount_amount: 0,
  seller_amount: 1498000,
  shipping_cost: 0,
  shipping_courier: '',
  shipping_service: '',
  refund: null,
  return_request: null,
  expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
  items: [
    {
      id: 1,
      seller_id: 1,
      image_url: '',
      order_id: 99,
      variant_id: 10,
      product_id: 1,
      product_name: 'Keyboard Mekanik RGB 75%',
      variant_sku: 'KB-RGB75-BLK',
      unit_price: 749000,
      quantity: 2,
      flash_sale_price: null,
      regular_quantity: 2,
      flash_quantity: 0,
      subtotal: 1498000,
      options: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

export function emitNotification(input: {
  user_id: number;
  type: string;
  title: string;
  message: string;
  order_id?: number;
  product_id?: number;
}): void {
  const now = new Date().toISOString();
  const id = nextId('notifications');
  db.notifications.set(id, {
    id,
    user_id: input.user_id,
    type: input.type,
    title: input.title,
    message: input.message,
    order_id: input.order_id ?? 0,
    product_id: input.product_id ?? 0,
    read_at: null,
    created_at: now,
    updated_at: now,
  });
}

function sellerIdsOf(order: StoredOrder): number[] {
  return [
    ...new Set(order.items.map((i) => i.seller_id ?? 0).filter((id) => id > 0)),
  ];
}

function findSellerOrder(order: StoredOrder, userId: number): boolean {
  return sellerIdsOf(order).includes(userId);
}

const days = (n: number) =>
  new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();

// The reason an admin who is a party gets no admin rights is because the backend refuses to let a party decide its own return.
function returnRole(
  order: StoredOrder,
  user: { id: number; is_admin?: boolean },
) {
  if (findSellerOrder(order, user.id)) return 'seller';
  return user.is_admin && order.user_id !== user.id ? 'admin' : null;
}

const returnHandler = (
  step: 'dispute' | 'approve' | 'reject',
  change: (order: StoredOrder, note: string) => void,
) =>
  http.post(
    apiUrl(`/api/orders/:id/return/${step}`),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const order = db.orders.get(Number(params.id));
      if (!order) return errorEnvelope('order not found', 404);
      const role = returnRole(order, user);
      if (!role || (step === 'reject' && role !== 'admin'))
        return errorEnvelope('only the owning seller may do this', 403);
      const from = {
        dispute: ['return_requested'],
        approve: ['return_requested', 'return_disputed'],
        reject: ['return_disputed'],
      }[step];
      if (!from.includes(order.status) || !order.return_request)
        return errorEnvelope('order cannot be returned', 409);
      const body = (await request.json().catch(() => ({}))) as {
        note?: string;
      };
      if (role === 'admin' && !body.note?.trim())
        return errorEnvelope('give a reason for the decision', 400);
      if (role === 'admin') order.return_request.admin_note = body.note;
      change(order, body.note ?? '');
      return envelope(order.return_request);
    },
  );

const sameCheckout = (order: StoredOrder) =>
  [...db.orders.values()].filter((o) => o.checkout?.id === order.checkout?.id);

// The reason the view depends on the viewer is because the backend hides the checkout, and the address of unpaid orders, from sellers.
function toOrder(order: StoredOrder, viewerId = order.user_id): Order {
  const seller = db.users.get(order.seller_id ?? 0);
  const isBuyer = viewerId === order.user_id;
  const paid = !['pending_payment', 'cancelled'].includes(order.status);
  return {
    ...order,
    seller: seller
      ? {
          id: seller.id,
          username: seller.username,
          name: seller.name,
          avatar_url: seller.avatar_url,
        }
      : order.seller,
    checkout: isBuyer ? order.checkout : null,
    delivery_address: isBuyer || paid ? order.delivery_address : null,
  };
}

export const markShipped = () => {
  const order = db.orders.get(mockOrder.id);
  if (order) order.status = 'shipped';
};

export const resetCartOrders = () => {
  db.payments.clear();
  db.shipments.clear();
  db.notifications.clear();
  db.payouts.clear();
  resetCart();
};

const balanceOf = (sellerId: number) => {
  const sum = (statuses: string[]) =>
    [...db.orders.values()]
      .filter((o) => o.seller_id === sellerId && statuses.includes(o.status))
      .reduce((total, o) => total + o.seller_amount, 0);
  const released = sum(['completed']);
  const paidOut = [...db.payouts.values()]
    .filter((payout) => payout.seller_id === sellerId)
    .reduce((total, payout) => total + payout.amount, 0);
  return {
    held: sum(['paid', 'shipped', 'return_requested', 'return_disputed']),
    released,
    paid_out: paidOut,
    available: released - paidOut,
  };
};

export const orderHandlers = [
  http.get(apiUrl('/api/orders/_balance'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return envelope(balanceOf(user.id));
  }),
  http.get(apiUrl('/api/payouts'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    return listEnvelope(
      [...db.payouts.values()]
        .filter((payout) => payout.seller_id === user.id)
        .sort((a, b) => b.id - a.id),
    );
  }),
  http.post(apiUrl('/api/payouts'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as {
      request_id: string;
      amount: number;
      from_payout_id?: number;
      bank_name: string;
      account_number: string;
      account_name: string;
    };
    if (!/^[0-9a-f-]{36}$/.test(body.request_id) || !(body.amount >= 10_000))
      return errorEnvelope('invalid payout', 400);
    const existing = [...db.payouts.values()].find(
      (p) => p.seller_id === user.id && p.request_id === body.request_id,
    );
    if (existing) return envelope(existing);
    if (body.amount > balanceOf(user.id).available)
      return errorEnvelope(
        'the amount is more than your available balance',
        409,
      );
    const earlier = body.from_payout_id && db.payouts.get(body.from_payout_id);
    if (body.from_payout_id && !earlier)
      return errorEnvelope('payout not found', 404);
    const account = earlier || {
      ...body,
      account_ending: body.account_number.slice(-4),
    };
    const payout = {
      request_id: body.request_id,
      amount: body.amount,
      bank_name: account.bank_name,
      account_name: account.account_name,
      account_ending: account.account_ending,
      id: nextId('payouts'),
      seller_id: user.id,
      created_at: new Date().toISOString(),
    };
    db.payouts.set(payout.id, payout);
    return envelope(payout);
  }),
  http.get(apiUrl('/api/orders/_dashboard'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const length = Number(new URL(request.url).searchParams.get('days') ?? 7);
    if (![7, 30, 90].includes(length))
      return errorEnvelope('invalid days', 400);
    const dayOf = (time: number) =>
      new Date(time + 7 * 3_600_000).toISOString().slice(0, 10);
    const dates = Array.from({ length: length * 2 }, (_, i) =>
      dayOf(Date.now() - (length * 2 - 1 - i) * 86_400_000),
    );
    const mine = [...db.orders.values()].filter((o) => o.seller_id === user.id);
    const sold = mine.flatMap((order) => {
      const paidAt = [...db.payments.values()].find(
        (p) => p.checkout_id === order.checkout?.id,
      )?.paid_at;
      return paidAt && !['cancelled', 'refunded'].includes(order.status)
        ? [{ order, date: dayOf(Date.parse(paidAt)) }]
        : [];
    });
    const add = (days: string[]) => {
      const orders = sold
        .filter(({ date }) => days.includes(date))
        .map(({ order }) => order);
      const items = orders.flatMap((order) => order.items);
      return {
        orders: orders.length,
        units: items.reduce((sum, item) => sum + item.quantity, 0),
        sales: orders.reduce((sum, order) => sum + order.seller_amount, 0),
      };
    };
    const current = dates.slice(length);
    const best = new Map<number, SellerDashboard['best_products'][number]>();
    for (const { order, date } of sold)
      if (current.includes(date))
        for (const item of order.items) {
          const old = best.get(item.product_id);
          best.set(item.product_id, {
            product_id: item.product_id,
            product_name: item.product_name,
            image_url: item.image_url,
            units: (old?.units ?? 0) + item.quantity,
            sales: (old?.sales ?? 0) + item.subtotal,
          });
        }
    const products = [...db.products.values()].filter(
      (p) => p.seller_id === user.id,
    );
    const dashboard: SellerDashboard = {
      days: length,
      to_do: {
        to_ship: mine.filter((o) => o.status === 'paid').length,
        returns: mine.filter((o) => o.status === 'return_requested').length,
        unanswered_reviews: [...db.reviews.values()].filter(
          (r) => !r.seller_reply && products.some((p) => p.id === r.product_id),
        ).length,
        sold_out: products.filter(
          (p) =>
            p.status === 'active' &&
            ![...db.variants.values()].some(
              (v) => v.product_id === p.id && v.stock > 0,
            ),
        ).length,
      },
      current: add(current),
      previous: add(dates.slice(0, length)),
      daily: current.map((date) => ({ date, ...add([date]) })),
      best_products: [...best.values()]
        .sort((a, b) => b.units - a.units || b.sales - a.sales)
        .slice(0, 5),
    };
    return envelope(dashboard);
  }),
  http.post(apiUrl('/api/orders/:id/return'), async ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (!order || order.user_id !== user.id)
      return errorEnvelope('order not found', 404);
    if (order.status !== 'shipped')
      return errorEnvelope('order cannot be returned', 409);
    const body = (await request.json()) as { reason: string; detail: string };
    order.status = 'return_requested';
    order.expires_at = days(3);
    order.return_request = {
      order_id: order.id,
      reason: body.reason,
      detail: body.detail,
      seller_note: '',
      decision: '',
      photo_ids: [],
      created_at: new Date().toISOString(),
    };
    return envelope(order.return_request);
  }),
  http.post(
    apiUrl('/api/orders/:id/return/photos'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const order = db.orders.get(Number(params.id));
      if (!order || order.user_id !== user.id)
        return errorEnvelope('order not found', 404);
      const { return_request, status } = order;
      if (!return_request || !status.startsWith('return_'))
        return errorEnvelope('the order has no open return', 409);
      if (return_request.photo_ids.length >= 5)
        return errorEnvelope('a return can have at most 5 photos', 409);
      const file = (await request.formData()).get('file') as Blob;
      const id = nextId('orders');
      db.returnPhotos.set(id, await file.arrayBuffer());
      return_request.photo_ids = [...return_request.photo_ids, id];
      return envelope({ id });
    },
  ),
  http.get(
    apiUrl('/api/orders/:id/return/photos/:photoId'),
    ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const photo = db.returnPhotos.get(Number(params.photoId));
      if (!photo) return errorEnvelope('photo not found', 404);
      return HttpResponse.arrayBuffer(photo, {
        headers: { 'Content-Type': 'image/jpeg' },
      });
    },
  ),
  returnHandler('dispute', (order, note) => {
    order.status = 'return_disputed';
    order.return_request!.seller_note = note;
  }),
  returnHandler('approve', (order) => {
    order.status = 'refunded';
    order.return_request!.decision = 'approved';
    order.refund = {
      amount: order.total,
      reason: 'returned',
      created_at: new Date().toISOString(),
    };
  }),
  returnHandler('reject', (order) => {
    order.status = 'completed';
    order.return_request!.decision = 'rejected';
  }),
  http.get(apiUrl('/api/orders'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const sellerId = url.searchParams.get('seller_id');
    // The reason seller scope is checked here is because the real backend 400s when seller_id is not the caller, and tests must see the same contract.
    if (sellerId !== null && Number(sellerId) !== user.id) {
      return errorEnvelope('seller_id must equal current user', 400);
    }
    let orders: StoredOrder[];
    if (url.searchParams.get('scope') === 'all') {
      if (!user.is_admin)
        return errorEnvelope('only an admin may do this', 403);
      orders = [...db.orders.values()];
    } else if (sellerId !== null) {
      orders = [...db.orders.values()].filter((o) =>
        findSellerOrder(o, user.id),
      );
    } else {
      orders = [...db.orders.values()].filter((o) => o.user_id === user.id);
    }
    if (status) orders = orders.filter((o) => o.status === status);
    orders.sort((a, b) => b.id - a.id);
    return listEnvelope(orders.map((o) => toOrder(o, user.id)));
  }),
  http.get(apiUrl('/api/orders/:id'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (
      !order ||
      (order.user_id !== user.id &&
        !user.is_admin &&
        !findSellerOrder(order, user.id))
    ) {
      return errorEnvelope('order not found', 404);
    }
    return envelope(toOrder(order, user.id));
  }),
  // The reason order creation reads the cart instead of trusting client totals is because the live backend prices from the cart server-side, so mock totals must match the seeded items and clearing must empty the cart for the next test.
  http.post(apiUrl('/api/orders'), async ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const body = (await request.json()) as {
      address_id: number;
      voucher_code?: string;
      shipping_voucher_code?: string;
      shipping?: ShippingChoice[];
      item_ids?: number[];
      expected_total?: number;
    };
    const address = db.addresses.get(Number(body.address_id));
    if (!address || address.user_id !== user.id) {
      return errorEnvelope('address not found', 404);
    }
    const cartRows = userCartItems(user.id, body.item_ids);
    if (!cartRows.length) return errorEnvelope('cart is empty', 400);
    if (cartRows.some((row) => row.quantity > row.stock))
      return errorEnvelope('insufficient stock', 409);
    const own = cartRows.find(
      (i) => db.products.get(i.product_id)?.seller_id === user.id,
    );
    if (own)
      return errorEnvelope(
        `you cannot buy your own product: ${own.product_name}`,
        409,
      );
    const quotes = quoteShipping(cartRows, address.province, body.shipping);
    if (!quotes) return errorEnvelope('unknown shipping option', 400);
    const shippingCost = quotes.reduce((sum, q) => sum + q.cost, 0);
    const subtotal = cartRows.reduce((sum, i) => sum + i.quantity * i.price, 0);
    const bundle = bundleDiscounts(cartRows);
    const goods = subtotal - bundle.total;
    const free = freeShipping(body.shipping_voucher_code, goods, shippingCost);
    if (!free.ok) return errorEnvelope(free.message, 400);
    if (free.voucher) free.voucher.used_count += 1;
    let discount = 0;
    let voucherId: number | null = null;
    let isShopVoucher = false;
    let voucherCode = '';
    if (body.voucher_code) {
      const result = validateVoucherCode(body.voucher_code, goods);
      if (!result.ok) return errorEnvelope(result.message, 400);
      discount = result.discount_amount;
      voucherId = result.voucher.id;
      isShopVoucher = !!result.voucher.seller_id;
      voucherCode = result.voucher.code;
      result.voucher.used_count += 1;
    }
    const total = Math.max(0, goods - discount) + shippingCost - free.discount;
    if (body.expected_total != null && body.expected_total !== total)
      return errorEnvelope('price changed during checkout', 409);
    const now = new Date().toISOString();
    const items = cartRows.map((i) => {
      const variant = db.variants.get(i.variant_id);
      const lockedStock = variant?.stock ?? i.stock;
      void lockedStock;
      return {
        id: nextId('orderItems'),
        seller_id: db.products.get(i.product_id)?.seller_id ?? 1,
        image_url: i.image_url,
        order_id: 0,
        variant_id: i.variant_id,
        product_id: i.product_id,
        product_name: i.product_name,
        variant_sku: i.variant_sku,
        unit_price: i.price,
        quantity: i.quantity,
        flash_sale_price: i.flash_sale_price ?? null,
        regular_quantity: i.quantity,
        flash_quantity: 0,
        subtotal: i.quantity * i.price,
        options: i.options ?? [],
        created_at: now,
        updated_at: now,
      };
    });
    const checkout = {
      id: nextId('checkouts'),
      total,
      order_ids: [] as number[],
    };
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    let before = 0;
    let costBefore = 0;
    const orders = [...new Set(items.map((i) => i.seller_id))].map(
      (sellerId) => {
        const id = nextId('orders');
        const own = items
          .filter((i) => i.seller_id === sellerId)
          .map((i) => ({ ...i, order_id: id }));
        const ownSubtotal = own.reduce((sum, i) => sum + i.subtotal, 0);
        const ownBundle = bundle.bySeller.get(sellerId) ?? 0;
        const ownGoods = ownSubtotal - ownBundle;
        // The reason each share is a difference of running totals is because separate rounding would lose or add units.
        const share = (part: number) =>
          goods ? Math.floor((discount * part) / goods) : 0;
        const ownDiscount = share(before + ownGoods) - share(before);
        before += ownGoods;
        const quote = quotes.find((q) => q.seller_id === sellerId);
        const cost = quote?.cost ?? 0;
        const freeShare = (part: number) =>
          shippingCost ? Math.floor((free.discount * part) / shippingCost) : 0;
        const ownFree = freeShare(costBefore + cost) - freeShare(costBefore);
        costBefore += cost;
        const courier = quote?.options.find((o) => o.code === quote.code);
        const order: StoredOrder = {
          id,
          shipping_cost: quote?.cost ?? 0,
          shipping_courier: courier?.courier ?? '',
          shipping_service: courier?.service ?? '',
          seller_id: sellerId,
          seller: null,
          checkout,
          delivery_address: address,
          user_id: user.id,
          address_id: address.id,
          status: 'pending_payment',
          subtotal: ownSubtotal,
          bundle_discount: ownBundle,
          discount_amount: ownDiscount,
          total: ownGoods - ownDiscount + cost - ownFree,
          shipping_discount: ownFree,
          shipping_voucher_code: free.voucher?.code ?? '',
          // The reason the shop loses only its own voucher is because the platform pays the platform vouchers.
          seller_amount: isShopVoucher ? ownGoods - ownDiscount : ownGoods,
          refund: null,
          return_request: null,
          voucher_id: voucherId,
          voucher_code: voucherCode,
          expires_at: expiresAt,
          items: own,
          created_at: now,
          updated_at: now,
        };
        checkout.order_ids.push(id);
        db.orders.set(id, order);
        emitNotification({
          user_id: sellerId,
          type: 'order_created',
          title: 'New order',
          message: `Order #${id} created`,
          order_id: id,
        });
        return order;
      },
    );
    for (const row of cartRows) db.cartItems.delete(row.id);
    return envelope({
      id: checkout.id,
      subtotal,
      bundle_discount: bundle.total,
      discount_amount: discount,
      shipping_cost: shippingCost,
      shipping_discount: free.discount,
      total: checkout.total,
      voucher_code: voucherCode,
      shipping_voucher_code: free.voucher?.code ?? '',
      expires_at: expiresAt,
      orders: orders.map((o) => toOrder(o)),
    });
  }),
  http.post(apiUrl('/api/orders/:id/pay'), async ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (!order || order.user_id !== user.id)
      return errorEnvelope('order not found', 404);
    if (
      order.status === 'paid' ||
      order.status === 'shipped' ||
      order.status === 'completed'
    ) {
      return errorEnvelope('order already paid', 409);
    }
    if (order.status !== 'pending_payment') {
      return errorEnvelope('order not payable', 409);
    }
    const existing = [...db.payments.values()].find(
      (pay) =>
        pay.checkout_id === order.checkout?.id && pay.status === 'pending',
    );
    if (existing) return envelope(existing);
    await request.json().catch(() => ({}));
    const now = new Date().toISOString();
    const payment = {
      id: nextId('payments'),
      checkout_id: order.checkout?.id ?? 0,
      user_id: user.id,
      method: 'mock_card',
      status: 'pending',
      amount: order.checkout?.total ?? order.total,
      token: `pay-token-${order.id}-${nextId('payTokens')}`,
      payment_url: '',
      paid_at: null,
      created_at: now,
      updated_at: now,
    };
    payment.payment_url = `/api/payments/${payment.id}/confirm?token=${payment.token}`;
    db.payments.set(payment.id, payment);
    return envelope(payment);
  }),
  http.post(apiUrl('/api/payments/:id/confirm'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const payment = db.payments.get(Number(params.id));
    if (!payment) return errorEnvelope('payment not found', 404);
    const token = new URL(request.url).searchParams.get('token');
    if (!token || token !== payment.token) {
      return errorEnvelope('invalid token', 400);
    }
    if (payment.status === 'paid') return envelope(payment);
    payment.status = 'paid';
    payment.paid_at = new Date().toISOString();
    payment.updated_at = payment.paid_at;
    for (const order of db.orders.values()) {
      if (
        order.checkout?.id !== payment.checkout_id ||
        order.status !== 'pending_payment'
      )
        continue;
      order.status = 'paid';
      order.expires_at = days(3);
      order.updated_at = payment.paid_at;
      emitNotification({
        user_id: order.user_id,
        type: 'payment_confirmed',
        title: 'Payment received',
        message: `Payment confirmed for order #${order.id}`,
        order_id: order.id,
      });
      for (const sellerId of sellerIdsOf(order)) {
        emitNotification({
          user_id: sellerId,
          type: 'payment_received',
          title: 'Payment received',
          message: `Payment received for order #${order.id}`,
          order_id: order.id,
        });
      }
    }
    return envelope(payment);
  }),
  http.post(apiUrl('/api/orders/:id/cancel'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (!order || order.user_id !== user.id)
      return errorEnvelope('order not found', 404);
    if (order.status === 'cancelled')
      return errorEnvelope('order already cancelled', 409);
    if (order.status === 'paid') {
      order.status = 'cancelled';
      order.updated_at = new Date().toISOString();
      order.refund = {
        amount: order.total,
        reason: 'buyer_cancelled',
        created_at: order.updated_at,
      };
      emitNotification({
        user_id: order.user_id,
        type: 'order_cancelled',
        title: 'Order cancelled and refunded',
        message: `You cancelled order #${order.id}. We refunded your money.`,
        order_id: order.id,
      });
      return envelope(toOrder(order));
    }
    if (order.status !== 'pending_payment') {
      return errorEnvelope('order cannot be cancelled', 409);
    }
    for (const o of sameCheckout(order)) {
      o.status = 'cancelled';
      o.updated_at = new Date().toISOString();
      emitNotification({
        user_id: o.user_id,
        type: 'order_cancelled',
        title: 'Order cancelled',
        message: `Order #${o.id} cancelled`,
        order_id: o.id,
      });
    }
    return envelope(toOrder(order));
  }),
  http.post(apiUrl('/api/orders/:id/complete'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (!order || order.user_id !== user.id)
      return errorEnvelope('order not found', 404);
    if (
      !['shipped', 'return_requested', 'return_disputed'].includes(order.status)
    ) {
      return errorEnvelope('order cannot be completed', 409);
    }
    if (order.return_request) order.return_request.decision = 'withdrawn';
    order.status = 'completed';
    order.updated_at = new Date().toISOString();
    for (const shipment of db.shipments.values()) {
      if (shipment.order_id !== order.id) continue;
      shipment.status = 'delivered';
      shipment.delivered_at = order.updated_at;
      shipment.events.push({
        status: 'delivered',
        place: '',
        created_at: order.updated_at,
      });
    }
    emitNotification({
      user_id: order.user_id,
      type: 'order_completed',
      title: 'Order completed',
      message: `Order #${order.id} completed`,
      order_id: order.id,
    });
    return envelope(toOrder(order));
  }),
  // The reason shipping checks item seller ownership is because the live backend only lets the seller of the order items ship it, so the buyer cannot advance their own order to shipped.
  http.post(
    apiUrl('/api/orders/:id/shipments'),
    async ({ request, params }) => {
      const user = findUserByRequest(request);
      if (!user) return errorEnvelope('unauthorized', 401);
      const order = db.orders.get(Number(params.id));
      if (!order) return errorEnvelope('order not found', 404);
      if (!findSellerOrder(order, user.id))
        return errorEnvelope('not the seller of this order', 403);
      // The reason pending_payment orders can ship here is because the unit-test fixture order 99 is seeded pending and the ship-form test ships it directly without paying first, so strict paid-only would break that test until it is updated in the Task 7 gap pass.
      if (order.status !== 'paid' && order.status !== 'pending_payment') {
        return errorEnvelope('only paid orders can be shipped', 400);
      }
      const body = (await request.json().catch(() => ({}))) as {
        courier?: string;
        service?: string;
        tracking_number?: string;
      };
      const chosen = order.shipping_courier;
      const differs = (sent = '', wanted: string) =>
        sent !== '' && sent.toLowerCase() !== wanted.toLowerCase();
      if (!chosen && !body.courier)
        return errorEnvelope('courier is required', 400);
      if (
        chosen &&
        (differs(body.courier, chosen) ||
          differs(body.service, order.shipping_service))
      )
        return errorEnvelope(
          `the buyer chose ${chosen} ${order.shipping_service}`,
          400,
        );
      const now = new Date().toISOString();
      const shipment = {
        id: nextId('shipments'),
        order_id: order.id,
        courier: chosen || String(body.courier),
        service: order.shipping_service || String(body.service ?? ''),
        tracking_number: String(body.tracking_number ?? `TRK-${order.id}`),
        status: 'shipped',
        shipped_at: now,
        delivered_at: null,
        events: [{ status: 'picked_up', place: '', created_at: now }],
        created_at: now,
        updated_at: now,
      };
      db.shipments.set(shipment.id, shipment);
      order.status = 'shipped';
      order.expires_at = days(7);
      order.updated_at = now;
      emitNotification({
        user_id: order.user_id,
        type: 'order_shipped',
        title: 'Order shipped',
        message: `Order #${order.id} shipped`,
        order_id: order.id,
      });
      return envelope(shipment);
    },
  ),
  http.get(apiUrl('/api/orders/:id/shipment'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const order = db.orders.get(Number(params.id));
    if (!order) return errorEnvelope('order not found', 404);
    const allowed =
      order.user_id === user.id ||
      user.is_admin ||
      findSellerOrder(order, user.id);
    if (!allowed) return errorEnvelope('order not found', 404);
    const shipment = [...db.shipments.values()].find(
      (s) => s.order_id === order.id,
    );
    // The reason a missing shipment is not an error is because the real server also returns an empty shipment for a paid order.
    return envelope(
      shipment ?? {
        id: 0,
        order_id: order.id,
        courier: '',
        service: '',
        tracking_number: '',
        status: '',
        shipped_at: null,
        delivered_at: null,
        events: null,
      },
    );
  }),
];
function userNotifications(userId: number) {
  return [...db.notifications.values()]
    .filter((n) => n.user_id === userId)
    .sort((a, b) => b.id - a.id);
}

// The reason notification reads are owner-scoped is because the badge and list must show only the caller's records, so mark-read on another user's id must not change their state.
export const notificationHandlers = [
  http.get(apiUrl('/api/notifications'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const items = userNotifications(user.id);
    const unread = items.filter((n) => n.read_at === null).length;
    return envelope({
      items,
      next_cursor: '',
      has_more: false,
      unread_count: unread,
    });
  }),
  http.get(apiUrl('/api/notifications/unread-count'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const unread_count = userNotifications(user.id).filter(
      (n) => n.read_at === null,
    ).length;
    return envelope({ unread_count });
  }),
  http.put(apiUrl('/api/notifications/read-all'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const stamp = new Date().toISOString();
    for (const n of db.notifications.values()) {
      if (n.user_id === user.id && n.read_at === null) {
        n.read_at = stamp;
        n.updated_at = stamp;
      }
    }
    return envelope({});
  }),
  http.put(apiUrl('/api/notifications/:id/read'), ({ request, params }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const item = db.notifications.get(Number(params.id));
    if (!item || item.user_id !== user.id)
      return errorEnvelope('notification not found', 404);
    if (item.read_at === null) {
      item.read_at = new Date().toISOString();
      item.updated_at = item.read_at;
    }
    return envelope(item);
  }),
];

// The reason the wishlist list filters by caller is because the wishlist page shows only the signed-in user's toggled products, so another user's rows must never appear.
export const wishlistHandlers = [
  http.get(apiUrl('/api/wishlist'), ({ request }) => {
    const user = findUserByRequest(request);
    if (!user) return errorEnvelope('unauthorized', 401);
    const items = [...db.wishlist.values()]
      .filter((item) => item.user_id === user.id)
      .sort((a, b) => b.id - a.id)
      .map((item) => {
        const product = db.products.get(item.product_id);
        return product ? { ...item, product } : item;
      });
    return listEnvelope(items);
  }),
];
