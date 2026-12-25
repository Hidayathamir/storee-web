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

export const mockUser: User = {
  id: 1,
  username: 'jane',
  name: 'Jane Doe',
  is_seller: true,
  email: 'jane@example.com',
  avatar_url: '',
  bio: '',
  email_verified_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

export const mockProduct: Product = {
  id: 1,
  seller_id: 1,
  seller: { id: 1, username: 'jane', name: 'Jane Doe', avatar_url: '' },
  name: 'Widget',
  slug: 'widget',
  description: 'A test widget',
  category_id: 1,
  status: 'active',
  price: 150000,
  average_rating: 4.5,
  review_count: 2,
  images: [],
  variants: [
    {
      id: 10,
      product_id: 1,
      sku: 'SKU-1',
      price: 150000,
      flash_sale_price: null,
      flash_available: 0,
      stock: 10,
      options: [{ name: 'Size', value: 'M' }],
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  ],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};
