import { HttpResponse } from 'msw';

import { env } from '@/config/env';
import { Product, User } from '@/types/api';

export const apiUrl = (path: string) => `${env.API_URL}${path}`;

export const envelope = <T>(data: T) =>
  HttpResponse.json({
    data,
    paging: null,
    error_message: '',
    error_detail: '',
  });

export const errorEnvelope = (message: string, status = 400) =>
  HttpResponse.json(
    { data: null, paging: null, error_message: message, error_detail: message },
    { status },
  );

export const listEnvelope = <T>(items: T[]) =>
  envelope({ items, next_cursor: '', has_more: false });

// The reason mock fixtures mirror the backend `make seed` data is because unit and live tests must agree on the same seller, product, voucher, and flash-sale names.
export const mockUser: User = {
  id: 1,
  username: 'rizky_pratama',
  name: 'Rizky Pratama',
  is_seller: true,
  email: 'rizky.pratama@gmail.com',
  avatar_url: 'https://randomuser.me/api/portraits/men/32.jpg',
  bio: 'Seller elektronik di Jakarta sejak 2021. Garansi resmi, kirim di hari yang sama.',
  email_verified_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

export const mockProduct: Product = {
  id: 1,
  seller_id: 1,
  seller: {
    id: 1,
    username: 'rizky_pratama',
    name: 'Rizky Pratama',
    avatar_url: 'https://randomuser.me/api/portraits/men/32.jpg',
  },
  name: 'Keyboard Mekanik RGB 75%',
  slug: 'keyboard-mekanik-rgb-75',
  description:
    'Keyboard mekanik 75% dengan switch hot-swap, keycap PBT, dan lampu RGB untuk kerja dan gaming.',
  category_id: 1,
  status: 'active',
  weight_grams: 1200,
  price: 749000,
  average_rating: 4.5,
  review_count: 2,
  sold_count: 0,
  images: [
    'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80&auto=format&fit=crop',
  ],
  variants: [
    {
      id: 10,
      product_id: 1,
      sku: 'KB-RGB75-BLK',
      price: 749000,
      flash_sale_price: null,
      flash_available: 0,
      stock: 25,
      options: [{ name: 'Color', value: 'Black' }],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
