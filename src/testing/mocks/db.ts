// The reason this store exists is because mock handlers need shared mutable state across requests, so one module owns the maps and id counters.
import type {
  Address,
  CartItem,
  Chat,
  ChatReport,
  Category,
  FlashSale,
  Notification,
  Order,
  Payment,
  Payout,
  Product,
  ProductReview,
  ProductVariant,
  Shipment,
  User,
  Voucher,
  WishlistItem,
} from '@/types/api';

import { mockProduct, mockUser } from './handlers/shared';

export type StoredUser = User & {
  password: string;
  banned_at?: string;
  ban_reason?: string;
};
export type StoredAddress = Address & { user_id: number };
export type StoredCartItem = CartItem & { user_id: number };
export type StoredChat = Chat & {
  client_message_id: string;
  photo?: ArrayBuffer;
};
export type StoredChatReport = Omit<
  ChatReport,
  'reporter' | 'reported' | 'reported_banned'
> & {
  reporter_id: number;
  reported_id: number;
  last_chat_id: number;
};
type ReviewExtras = 'photos' | 'seller_reply' | 'seller_replied_at';
export type StoredReview = Omit<ProductReview, 'author' | ReviewExtras> &
  Partial<Pick<ProductReview, ReviewExtras>>;
export type StoredPayout = Payout & { seller_id: number; request_id: string };
export type StoredOrder = Order & { user_id: number };

// The reason these maps use numeric ids is because the real API returns numeric ids, so fixtures and created entities stay type-compatible.
export type StoredBundleDeal = {
  id: number;
  seller_id: number;
  name: string;
  min_quantity: number;
  percent: number;
  starts_at: string;
  ends_at: string;
  product_ids: number[];
};

export type StoredProductReport = {
  id: number;
  product_id: number;
  reporter_id: number;
  reason: string;
  note: string;
  resolved_at: string | null;
  created_at: string;
};

export const db = {
  users: new Map<number, StoredUser>(),
  addresses: new Map<number, StoredAddress>(),
  categories: new Map<number, Category>(),
  products: new Map<number, Product>(),
  variants: new Map<number, ProductVariant>(),
  cartItems: new Map<number, StoredCartItem>(),
  orders: new Map<number, StoredOrder>(),
  payments: new Map<number, Payment>(),
  shipments: new Map<number, Shipment>(),
  vouchers: new Map<number, Voucher>(),
  flashSales: new Map<number, FlashSale>(),
  bundleDeals: new Map<number, StoredBundleDeal>(),
  reviews: new Map<number, StoredReview>(),
  wishlist: new Map<number, WishlistItem>(),
  notifications: new Map<number, Notification>(),
  payouts: new Map<number, StoredPayout>(),
  returnPhotos: new Map<number, ArrayBuffer>(),
  productReports: new Map<number, StoredProductReport>(),
  // The reason the key is the user is because each user has one list of viewed products, newest first.
  views: new Map<number, number[]>(),
  // The reason the key is "follower-shop" is because a user follows a shop only once.
  follows: new Map<string, { follower: number; shop: number }>(),
  chats: new Map<number, StoredChat>(),
  chatBlocks: new Map<string, true>(),
  chatReports: new Map<number, StoredChatReport>(),
};

const counters = new Map<string, number>();

export function nextId(table: string): number {
  const next = (counters.get(table) ?? 1000) + 1;
  counters.set(table, next);
  return next;
}

export function findUserByToken(
  token: string | null | undefined,
): StoredUser | null {
  if (!token) return null;
  if (token.startsWith('test-jwt-token-')) {
    const id = Number(token.slice('test-jwt-token-'.length));
    const user = db.users.get(id);
    return user && !user.banned_at ? user : null;
  }
  if (token === 'test-jwt-token') return db.users.get(mockUser.id) ?? null;
  return null;
}

export function findUserByRequest(request: Request): StoredUser | null {
  const auth = request.headers.get('Authorization') ?? '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  const byBearer = findUserByToken(bearer);
  if (byBearer) return byBearer;
  const cookie = request.headers.get('Cookie') ?? '';
  // The reason only the first access_token pair is trusted is because MSW appends its stored response cookies after the browser's own cookie, so the first pair is the browser's current value and later pairs are stale logins from earlier seeding or tests.
  const match = /(?:^|;\s*)access_token=([^;]*)/.exec(cookie);
  if (match) return findUserByToken(decodeURIComponent(match[1]));
  return null;
}

// The reason seeding runs at server start is because the express mock server must serve fixtures before the first request, so reset and seed happen together.
export function seedStore(): void {
  for (const map of Object.values(db)) map.clear();
  counters.clear();
  db.users.set(mockUser.id, { ...mockUser, password: 'password1234' });
  // The reason an admin is seeded is because only an admin may write categories, as with the backend `make seed` data.
  db.users.set(9000, {
    ...mockUser,
    id: 9000,
    username: 'admin_storee',
    name: 'Admin Storee',
    email: 'admin.storee@example.com',
    is_seller: false,
    is_admin: true,
    password: 'password1234',
  });
  // The reason the fixture category is seeded is because the fixture product references category 1, so listing filters must resolve it.
  db.categories.set(1, {
    id: 1,
    name: 'Elektronik',
    slug: 'elektronik',
    parent_id: null,
    children: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  });
  db.products.set(mockProduct.id, mockProduct);
  for (const variant of mockProduct.variants ?? []) {
    db.variants.set(variant.id, variant);
  }
  // The reason the fixture address is seeded for the fixture user is because unit tests render the addresses page against the mock server without a login step, so the saved address must already exist.
  // The reason the fixture voucher and cart item are seeded here is because resetMockState reseeds the store last on every reset, so fixtures placed in this function survive while per-handler resets cannot.
  db.vouchers.set(1, {
    id: 1,
    seller_id: mockUser.id,
    per_user_limit: 1,
    code: 'HEMAT10',
    discount_type: 'percent',
    discount_value: 10,
    min_spend: 100000,
    usage_limit: 5,
    used_count: 0,
    max_discount: 0,
    starts_at: '2026-01-01T00:00:00Z',
    expires_at: '2099-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  });
  db.cartItems.set(1, {
    id: 1,
    cart_id: 1,
    user_id: mockUser.id,
    variant_id: 10,
    quantity: 2,
    product_id: mockProduct.id,
    product_name: mockProduct.name,
    seller_id: 2,
    seller_name: 'Toko Dua',
    variant_sku: 'KB-RGB75-BLK',
    price: 749000,
    flash_sale_price: null,
    flash_available: 0,
    stock: 25,
    image_url: '',
    options: [{ name: 'Size', value: 'M' }],
    subtotal: 1498000,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  });
  // The reason fixture order 99 is seeded here is because resetMockState reseeds last, so unit tests that open an order page without creating one still find the pending_payment fixture.
  // The reason the fixture flash sale is seeded here is because the seller flash-sales page lists the seeded sale in unit tests, so it must survive the store reseed.
  db.flashSales.set(1, {
    id: 1,
    seller_id: mockUser.id,
    name: 'Flash Sale Payday',
    starts_at: '2026-01-01T00:00:00Z',
    ends_at: '2099-01-01T00:00:00Z',
    variants: [
      {
        id: 1,
        flash_sale_id: 1,
        variant_id: 10,
        flash_price: 100000,
        flash_stock: 3,
        flash_used: 0,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  });
  db.orders.set(99, {
    id: 99,
    seller_id: 1,
    seller: null,
    checkout: { id: 99, total: 1498000, order_ids: [99] },
    delivery_address: null,
    seller_amount: 1498000,
    shipping_cost: 0,
    shipping_courier: '',
    shipping_service: '',
    refund: null,
    return_request: null,
    user_id: mockUser.id,
    address_id: 1,
    status: 'pending_payment',
    total: 1498000,
    subtotal: 1498000,
    voucher_id: null,
    voucher_code: '',
    bundle_discount: 0,
    discount_amount: 0,
    shipping_voucher_code: '',
    shipping_discount: 0,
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
  });
  db.addresses.set(1, {
    id: 1,
    user_id: mockUser.id,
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
  });
}

export function initializeDb(): Promise<void> {
  seedStore();
  return Promise.resolve();
}

// The reason seeding also runs at module load is because unit tests reset state only after each case, so the store must hold fixtures before the first test runs.
seedStore();
