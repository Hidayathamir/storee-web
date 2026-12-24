export type BaseEntity = { id: number | string };

// Types mirror the storee backend wire format (snake_case).
// Source: GET http://localhost:23001/swagger/doc.json (internal/dto).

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

export type User = {
  id: number;
  username: string;
  name: string;
  email: string;
  avatar_url: string;
  bio: string;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type UserLoginResponse = {
  id: number;
  username: string;
  name: string;
  avatar_url: string;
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
  stock: number;
  options: VariantOption[];
  created_at: string;
  updated_at: string;
};

export type Product = {
  id: number;
  name: string;
  slug: string;
  description: string;
  category_id: number;
  status: string;
  price: number | null;
  average_rating: number;
  review_count: number;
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
  variant_sku: string;
  price: number;
  flash_sale_price: number | null;
  flash_available: number;
  stock: number;
  image_url: string;
  options: VariantOption[];
  subtotal: number;
  created_at: string;
  updated_at: string;
};

export type Cart = {
  id: number;
  user_id: number;
  items: CartItem[];
  total: number;
  created_at: string;
  updated_at: string;
};

export type CartPreview = {
  subtotal: number;
  discount_amount: number;
  total: number;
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
  order_id: number;
  variant_id: number;
  product_id: number;
  product_name: string;
  variant_sku: string;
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

export type Order = {
  id: number;
  user_id: number;
  address_id: number;
  status: string;
  total: number;
  subtotal: number;
  voucher_id: number | null;
  voucher_code: string;
  discount_amount: number;
  expires_at: string;
  items: OrderItem[];
  created_at: string;
  updated_at: string;
};

export type Payment = {
  id: number;
  order_id: number;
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
  created_at: string;
  updated_at: string;
};

export type ProductReview = {
  id: number;
  product_id: number;
  user_id: number;
  rating: number;
  review_text: string;
  created_at: string;
  updated_at: string;
};

export type ProductReviewSummary = {
  average_rating: number;
  review_count: number;
  [key: string]: unknown;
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
  order_id: number;
  read_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ListNotificationsResponse = ListResponse<Notification> & {
  unread_count: number;
};
