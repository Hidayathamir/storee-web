import { http } from 'msw';

import { apiUrl, envelope, listEnvelope } from './shared';

const now = '2026-01-01T00:00:00Z';

export const mockFlashSale = {
  id: 1,
  name: 'Big Sale',
  starts_at: now,
  ends_at: '2027-01-01T00:00:00Z',
  variants: [
    {
      id: 1,
      flash_sale_id: 1,
      variant_id: 10,
      flash_price: 100000,
      flash_stock: 3,
      flash_used: 0,
      created_at: now,
      updated_at: now,
    },
  ],
  created_at: now,
  updated_at: now,
};

export const mockVoucher = {
  id: 1,
  code: 'SAVE10',
  discount_type: 'percent',
  discount_value: 10,
  min_spend: 100000,
  usage_limit: 5,
  used_count: 0,
  expires_at: '2027-01-01T00:00:00Z',
  created_at: now,
  updated_at: now,
};

export const promoHandlers = [
  http.get(apiUrl('/api/flash-sales'), () => listEnvelope([mockFlashSale])),
  http.get(apiUrl('/api/flash-sales/:id'), () => envelope(mockFlashSale)),
  http.post(apiUrl('/api/flash-sales'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({
      ...mockFlashSale,
      ...body,
      variants: mockFlashSale.variants,
    });
  }),
  http.put(apiUrl('/api/flash-sales/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockFlashSale, ...body, id: Number(params.id) });
  }),
  http.delete(apiUrl('/api/flash-sales/:id'), () => envelope('deleted')),

  http.get(apiUrl('/api/vouchers'), () => listEnvelope([mockVoucher])),
  http.get(apiUrl('/api/vouchers/:id'), () => envelope(mockVoucher)),
  http.post(apiUrl('/api/vouchers'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockVoucher, ...body, id: 9 });
  }),
  http.put(apiUrl('/api/vouchers/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockVoucher, ...body, id: Number(params.id) });
  }),
  http.delete(apiUrl('/api/vouchers/:id'), () => envelope('deleted')),
];
