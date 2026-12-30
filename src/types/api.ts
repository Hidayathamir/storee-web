export type BaseEntity = { id: number | string };

export type PageMetadata = {
  page: number;
  size: number;
  total_item: number;
  total_page: number;
};

export type ListResponse<T> = {
  items: T[];
  next_cursor: string;
  has_more: boolean;
};

export type SellerSummary = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
};

export type Shop = SellerSummary & {
  banned?: boolean;
  bio: string;
  joined_at: string | null;
  product_count: number;
  follower_count: number;
  review_count: number;
  average_rating: number;
};

export type User = {
  id: number;
  username: string;
  name: string;
  email: string;
  avatar_url: string;
  bio: string;
  email_verified_at: string | null;
  // The reason is_seller is optional here is because older mock fixtures and partial responses may omit it; treat undefined as not a seller.
  is_seller?: boolean;
  is_admin?: boolean;
  created_at: string;
  updated_at: string;
};

export type UserLoginResponse = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
  is_seller?: boolean;
  is_admin?: boolean;
  token: string;
  created_at: string;
  updated_at: string;
};

export type RegisterUserRequest = {
  email: string;
  name: string;
  password: string;
  username: string;
};

export type LoginUserRequest = {
  username: string;
  password: string;
};

export type UpdateUserRequest = {
  name?: string;
  avatar_url?: string;
  bio?: string;
  password?: string;
  current_password?: string;
};

export type VariantOption = {
  name: string;
  value: string;
};

export type ProductVariant = {
  id: number;
  product_id: number;
  sku: string;
  price: number;
  flash_sale_price: number | null;
  flash_available: number;
  flash_ends_at?: string | null;
  stock: number;
  options: VariantOption[];
  created_at: string;
  updated_at: string;
};

export type Product = {
  id: number;
  seller_id?: number;
  seller?: SellerSummary | null;
  name: string;
  slug: string;
  description: string;
  category_id: number;
  status: string;
  weight_grams: number;
  price: number | null;
  average_rating: number;
  review_count: number;
  sold_count: number;
  removed_reason?: string;
  images: string[];
  variants: ProductVariant[];
  created_at: string;
  updated_at: string;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  children: Category[];
  created_at: string;
  updated_at: string;
};

export type CartItem = {
  id: number;
  cart_id: number;
  variant_id: number;
  quantity: number;
  product_id: number;
  product_name: string;
  seller_id: number;
  seller_name: string;
  variant_sku: string;
  price: number;
  flash_sale_price: number | null;
  flash_available: number;
  stock: number;
  image_url: string;
  options: VariantOption[];
  subtotal: number;
  // The reason this is optional is because older responses omit it; treat undefined as available.
  unavailable?: boolean;
  created_at: string;
  updated_at: string;
};

export type Cart = {
  id: number;
  user_id: number;
  items: CartItem[];
  bundle_discount: number;
  total: number;
  created_at: string;
  updated_at: string;
};

export type CartPreview = {
  subtotal: number;
  bundle_discount: number;
  discount_amount: number;
  shipping_cost: number;
  shipping_discount: number;
  shipping: ShippingQuote[];
  total: number;
};

export type ShippingChoice = { seller_id: number; code: string };

// The reason the platform has seller_id 0 is because its products have no seller, but its parcel still needs a courier.
export type ShippingQuote = {
  seller_id: number;
  seller_name: string;
  weight_grams: number;
  code: string;
  cost: number;
  options: { code: string; courier: string; service: string; cost: number }[];
};

export type Address = {
  id: number;
  user_id: number;
  label: 'home' | 'office' | 'other' | string;
  recipient_name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  postal_code: string;
  detail: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type CreateAddressRequest = {
  label: 'home' | 'office' | 'other';
  recipient_name: string;
  phone: string;
  province: string;
  city: string;
  district: string;
  postal_code: string;
  detail: string;
  is_default?: boolean;
};

export type OrderItem = {
  id: number;
  seller_id?: number;
  order_id: number;
  variant_id: number;
  product_id: number;
  product_name: string;
  variant_sku: string;
  image_url: string;
  unit_price: number;
  quantity: number;
  flash_sale_price: number | null;
  regular_quantity: number;
  flash_quantity: number;
  subtotal: number;
  options: VariantOption[];
  created_at: string;
  updated_at: string;
};

// The reason the checkout is separate from the order is because one payment covers one order per shop.
export type OrderCheckout = {
  id: number;
  total: number;
  order_ids: number[];
};

export type Checkout = {
  id: number;
  subtotal: number;
  bundle_discount: number;
  discount_amount: number;
  shipping_cost: number;
  shipping_discount: number;
  total: number;
  voucher_code: string;
  shipping_voucher_code: string;
  expires_at: string;
  orders: Order[];
};

export type OrderReturn = {
  order_id: number;
  reason: string;
  detail: string;
  seller_note: string;
  admin_note?: string;
  decision: '' | 'approved' | 'rejected' | 'withdrawn';
  photo_ids: number[];
  created_at: string;
};

export type SellerSales = { orders: number; units: number; sales: number };
export type SellerDashboard = {
  days: number;
  to_do: {
    to_ship: number;
    returns: number;
    unanswered_reviews: number;
    sold_out: number;
  };
  current: SellerSales;
  previous: SellerSales;
  daily: (SellerSales & { date: string })[];
  best_products: {
    product_id: number;
    product_name: string;
    image_url: string;
    units: number;
    sales: number;
  }[];
};
export type SellerBalance = {
  held: number;
  released: number;
  paid_out: number;
  available: number;
};

export type Payout = {
  id: number;
  amount: number;
  bank_name: string;
  account_ending: string;
  account_name: string;
  created_at: string;
};

export type Order = {
  id: number;
  seller_id: number | null;
  seller: Product['seller'];
  // The reason the checkout can be null is because sellers must not see the other orders of the buyer.
  checkout: OrderCheckout | null;
  // The reason this can be null is because sellers get the address only after payment.
  delivery_address: Pick<
    Address,
    | 'recipient_name'
    | 'phone'
    | 'province'
    | 'city'
    | 'district'
    | 'postal_code'
    | 'detail'
  > | null;
  user_id: number;
  address_id: number;
  status: string;
  total: number;
  subtotal: number;
  voucher_id: number | null;
  voucher_code: string;
  shipping_voucher_code: string;
  bundle_discount: number;
  discount_amount: number;
  seller_amount: number;
  shipping_cost: number;
  shipping_discount: number;
  // The reason the courier can be empty is because orders from before shipping costs have none.
  shipping_courier: string;
  shipping_service: string;
  refund: { amount: number; reason: string; created_at: string } | null;
  return_request: OrderReturn | null;
  // The reason one field serves every status is because each status has one deadline: to pay, to ship, to complete by itself, or to answer a return.
  expires_at: string;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
};

export type Payment = {
  id: number;
  checkout_id: number;
  user_id: number;
  method: string;
  status: string;
  amount: number;
  token: string;
  payment_url: string;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
};

export type Shipment = {
  id: number;
  order_id: number;
  courier: string;
  service: string;
  tracking_number: string;
  status: string;
  shipped_at: string | null;
  delivered_at: string | null;
  events: ShipmentEvent[];
  created_at: string;
  updated_at: string;
};

export type ShipmentEvent = {
  status: string;
  place: string;
  created_at: string;
};

export type ProductReview = {
  id: number;
  product_id: number;
  user_id: number;
  // The reason the name is optional is because only the list of a seller has it.
  product_name?: string;
  author: { name: string; avatar_url: string };
  rating: number;
  review_text: string;
  photos: { id: number; url: string }[];
  seller_reply: string;
  seller_replied_at: string | null;
  created_at: string;
  updated_at: string;
};

export type MyReview = { review: ProductReview | null; can_review: boolean };
export type ProductReviewSummary = {
  product_id: number;
  average_rating: number;
  review_count: number;
  rating_counts: Record<string, number>;
  photo_review_count: number;
};

export type WishlistItem = {
  id: number;
  user_id: number;
  product_id: number;
  product: Product | null;
  created_at: string;
  updated_at: string;
};

export type Notification = {
  id: number;
  user_id: number;
  type: string;
  title: string;
  message: string;
  // The reason one of the two IDs is 0 is because the news is about an order or about a product.
  order_id: number;
  product_id: number;
  read_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ChatProduct = {
  id: number;
  name: string;
  image_url: string;
  price: number | null;
};

export type Chat = {
  id: number;
  sender_id: number;
  recipient_id: number;
  content: string;
  product_id: number | null;
  product: ChatProduct | null;
  has_photo: boolean;
  read_at: string | null;
  created_at: string;
};

export type ChatPeer = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
};

export type Conversation = {
  peer: ChatPeer;
  last_chat: Chat;
  unread_count: number;
};

export type ConversationPage = { items: Conversation[]; has_more: boolean };

export type ChatThread = {
  peer: ChatPeer;
  blocked: boolean;
  items: Chat[];
  has_more: boolean;
};

export type ChatReport = {
  id: number;
  reporter: ChatPeer;
  reported: ChatPeer;
  reported_banned: boolean;
  reason: string;
  note: string;
  resolved_at: string | null;
  created_at: string;
};

export type BannedUser = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
  reason: string;
  banned_at: string;
};

export type BannedUserPage = { items: BannedUser[]; has_more: boolean };

export type ChatReportPage = { items: ChatReport[]; has_more: boolean };

export type ChatReportDetail = { report: ChatReport; chats: Chat[] };

export type ListNotificationsResponse = ListResponse<Notification> & {
  unread_count: number;
};

export type CreateProductRequest = {
  category_id: number;
  description?: string;
  images?: string[];
  name: string;
  slug: string;
  status?: 'draft' | 'active';
  weight_grams?: number;
};
export type UpdateProductRequest = CreateProductRequest;
export type CreateProductVariantRequest = {
  sku: string;
  price?: number;
  stock?: number;
  options?: VariantOption[];
};
// The reason stock is optional here is because sales change it while the form is open; send it only with the expected_stock the seller saw.
export type UpdateProductVariantRequest = Omit<
  CreateProductVariantRequest,
  'stock'
> & { stock?: number; expected_stock?: number };
export type CreateCategoryRequest = {
  name: string;
  slug: string;
  parent_id?: number | null;
};
export type UpdateCategoryRequest = CreateCategoryRequest;
export type FlashSaleVariant = {
  id: number;
  flash_sale_id: number;
  variant_id: number;
  flash_price: number;
  flash_stock: number;
  flash_used: number;
  created_at: string;
  updated_at: string;
};
export type FlashSale = {
  id: number;
  seller_id: number | null;
  name: string;
  starts_at: string;
  ends_at: string;
  variants: FlashSaleVariant[];
  created_at: string;
  updated_at: string;
};
export type CreateFlashSaleRequest = {
  name: string;
  starts_at: string;
  ends_at: string;
  variants: {
    variant_id: number;
    flash_price?: number;
    flash_stock?: number;
  }[];
};
export type UpdateFlashSaleRequest = {
  name: string;
  starts_at: string;
  ends_at: string;
};
export type Voucher = {
  id: number;
  // The reason seller_id can be null is because platform vouchers have no shop.
  seller_id: number | null;
  // The reason 0 is possible is because vouchers from before this limit allow any number of uses.
  per_user_limit: number;
  code: string;
  discount_type: 'amount' | 'percent' | 'shipping' | string;
  discount_value: number;
  min_spend: number;
  usage_limit: number;
  used_count: number;
  // The reason 0 is possible is because only a percent voucher can have a maximum.
  max_discount: number;
  starts_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
};
// The reason a voucher in the cart can have a reason is because the buyer must see why it does not work yet.
export type CartVoucher = Voucher & { saving: number; reason: string };
export type CreateVoucherRequest = {
  code: string;
  discount_type: 'amount' | 'percent' | 'shipping';
  discount_value: number;
  expires_at: string;
  min_spend?: number;
  usage_limit?: number;
  per_user_limit?: number;
  max_discount?: number;
  starts_at?: string;
};
export type UpdateVoucherRequest = CreateVoucherRequest;
export type CreateShipmentRequest = {
  courier?: string;
  service?: string;
  tracking_number: string;
};
export type SellerPublicUser = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
  bio: string;
  created_at: string;
  updated_at: string;
};
export type SellerFollow = {
  id?: number;
  follower_id?: number;
  seller_id?: number;
  [key: string]: unknown;
};

export type ProductReport = {
  id: number;
  product_id: number;
  product_name: string;
  product_image_url: string;
  product_status: string;
  seller: SellerSummary | null;
  reporter: SellerSummary;
  reason: string;
  note: string;
  resolved_at: string | null;
  created_at: string;
};

export type BundleDeal = {
  id: number;
  name: string;
  min_quantity: number;
  percent: number;
  starts_at: string;
  ends_at: string;
  products: Product[];
};
