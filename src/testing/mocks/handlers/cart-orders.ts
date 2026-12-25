import { HttpResponse, http } from 'msw';

import { Address, Cart } from '@/types/api';

import { db, findUserByRequest, nextId, type StoredAddress } from '../db';

import {
  apiUrl,
  envelope,
  errorEnvelope,
  listEnvelope,
  mockProduct,
} from './shared';

export const mockAddress: Address = {
  id: 1,
  user_id: 1,
  label: 'home',
  recipient_name: 'Rizky Pratama',
  phone: '0812',
  province: 'DKI Jakarta',
  city: 'Jakarta',
  district: 'Kebayoran',
  postal_code: '12110',
  detail: 'Jl. X No.1',
  is_default: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const emptyCart: Cart = {
  id: 1,
  user_id: 1,
  items: [],
  total: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const cartWithItem: Cart = {
  ...emptyCart,
  total: 1498000,
  items: [
    {
      id: 1,
      cart_id: 1,
      variant_id: 10,
      quantity: 2,
      product_id: mockProduct.id,
      product_name: mockProduct.name,
      variant_sku: 'KB-RGB75-BLK',
      price: 749000,
      flash_sale_price: null,
      flash_available: 0,
      stock: 10,
      image_url: '',
      options: [{ name: 'Size', value: 'M' }],
      subtotal: 1498000,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ],
};

const cartItems = [{ ...cartWithItem.items[0] }];

const cartTotal = () =>
  cartItems.reduce((sum, i) => sum + i.quantity * i.price, 0);

const cartSnapshot = () => ({
  ...emptyCart,
  items: [...cartItems],
  total: cartTotal(),
});

export const resetCart = () => {
  cartItems.length = 0;
  cartItems.push({ ...cartWithItem.items[0] });
};

export const cartHandlers = [
  http.get(apiUrl('/api/cart'), () => envelope(cartSnapshot())),
  http.post(apiUrl('/api/cart/items'), async ({ request }) => {
    const body = (await request.json()) as {
      variant_id: number;
      quantity: number;
    };
    const existing = cartItems.find((i) => i.variant_id === body.variant_id);
    if (existing) {
      existing.quantity += body.quantity ?? 1;
      existing.subtotal = existing.quantity * existing.price;
      return envelope(existing);
    }
    const item = {
      ...cartWithItem.items[0],
      id: cartItems.length + 1,
      variant_id: body.variant_id,
      quantity: body.quantity ?? 1,
    };
    item.subtotal = item.quantity * item.price;
    cartItems.push(item);
    return envelope(item);
  }),
  http.put(apiUrl('/api/cart/items/:id'), async ({ request, params }) => {
    const body = (await request.json()) as { quantity: number };
    const item = cartItems.find((i) => i.id === Number(params.id));
    if (!item) return envelope(cartSnapshot().items[0]);
    item.quantity = body.quantity;
    item.subtotal = item.quantity * item.price;
    return envelope(item);
  }),
  http.delete(apiUrl('/api/cart/items/:id'), ({ params }) => {
    const index = cartItems.findIndex((i) => i.id === Number(params.id));
    if (index >= 0) cartItems.splice(index, 1);
    return envelope('removed');
  }),
  http.post(apiUrl('/api/cart/preview'), () =>
    envelope({
      subtotal: cartTotal(),
      discount_amount: 0,
      shipping_cost: 0,
      shipping_method: 'manual',
      total: cartTotal(),
    }),
  ),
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

const mockOrder = {
  id: 99,
  user_id: 1,
  address_id: 1,
  status: 'pending_payment',
  total: 1498000,
  subtotal: 1498000,
  voucher_id: null,
  voucher_code: '',
  discount_amount: 0,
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
let orderStatus = 'pending_payment';
let shipmentShipped = false;

export const markShipped = () => {
  shipmentShipped = true;
  orderStatus = 'shipped';
};

export const resetCartOrders = () => {
  shipmentShipped = false;
  resetCart();
  orderStatus = 'pending_payment';
};

export const orderHandlers = [
  http.get(apiUrl('/api/orders'), ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    // The reason seller scope is checked here is because the real backend 400s when seller_id is not the caller, and tests must see the same contract.
    const sellerId = url.searchParams.get('seller_id');
    if (sellerId !== null && Number(sellerId) !== 1) {
      return errorEnvelope('seller_id must equal current user', 400);
    }
    const order = { ...mockOrder, status: orderStatus };
    if (status && order.status !== status) return listEnvelope([]);
    return listEnvelope([order]);
  }),
  http.get(apiUrl('/api/orders/:id'), ({ params }) =>
    envelope({
      id: Number(params.id),
      user_id: 1,
      address_id: 1,
      status: orderStatus,
      total: 1498000,
      subtotal: 1498000,
      voucher_id: null,
      voucher_code: '',
      discount_amount: 0,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      items: [
        {
          id: 1,
          order_id: Number(params.id),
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
    }),
  ),
  http.post(apiUrl('/api/orders'), async ({ request }) => {
    const body = (await request.json()) as { address_id: number };
    return envelope({
      id: 99,
      user_id: 1,
      address_id: body.address_id,
      status: 'pending_payment',
      total: 1498000,
      subtotal: 1498000,
      voucher_id: null,
      voucher_code: '',
      discount_amount: 0,
      expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      items: [],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
  http.post(apiUrl('/api/orders/:id/pay'), () =>
    envelope({
      id: 7,
      order_id: 99,
      user_id: 1,
      method: 'mock_card',
      status: 'pending',
      amount: 1498000,
      token: 'pay-token-1',
      payment_url: '/api/payments/7/confirm?token=pay-token-1',
      paid_at: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    }),
  ),
  http.post(apiUrl('/api/payments/:id/confirm'), ({ request }) => {
    const token = new URL(request.url).searchParams.get('token');
    if (token !== 'pay-token-1') {
      return HttpResponse.json(
        {
          data: null,
          paging: null,
          error_message: 'invalid token',
          error_detail: 'invalid token',
        },
        { status: 400 },
      );
    }
    return envelope({
      id: 7,
      order_id: 99,
      user_id: 1,
      method: 'mock_card',
      status: 'paid',
      amount: 1498000,
      token: '',
      payment_url: '',
      paid_at: new Date().toISOString(),
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
  http.post(apiUrl('/api/orders/:id/cancel'), () => {
    orderStatus = 'cancelled';
    return envelope({ status: 'cancelled' });
  }),
  http.post(apiUrl('/api/orders/:id/complete'), () => {
    orderStatus = 'completed';
    return envelope({ status: 'completed' });
  }),
  http.get(apiUrl('/api/orders/:id/shipment'), () => {
    if (!shipmentShipped) {
      return HttpResponse.json(
        {
          data: null,
          paging: null,
          error_message: 'shipment not found',
          error_detail: 'shipment not found',
        },
        { status: 404 },
      );
    }
    return envelope({
      id: 1,
      order_id: 99,
      courier: 'JNE',
      service: 'REG',
      tracking_number: 'TRK1',
      status: 'shipped',
      shipped_at: '2026-01-01T00:00:00Z',
      delivered_at: null,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    });
  }),
];

export const notificationHandlers = [
  http.get(apiUrl('/api/notifications'), () =>
    envelope({ items: [], next_cursor: '', has_more: false, unread_count: 0 }),
  ),
  http.get(apiUrl('/api/notifications/unread-count'), () =>
    envelope({ unread_count: 0 }),
  ),
  http.put(apiUrl('/api/notifications/:id/read'), () => envelope({})),
  http.put(apiUrl('/api/notifications/read-all'), () => envelope({})),
];

export const wishlistHandlers = [
  http.get(apiUrl('/api/wishlist'), () => listEnvelope([])),
];
