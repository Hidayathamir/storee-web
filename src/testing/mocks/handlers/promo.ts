import { http } from 'msw';

import { apiUrl, envelope, listEnvelope } from './shared';

const now = '2026-01-01T00:00:00Z';

export const mockFlashSale = {
  id: 1,
  name: 'Flash Sale Payday',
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
  code: 'HEMAT10',
  discount_type: 'percent',
  discount_value: 10,
  min_spend: 100000,
  usage_limit: 5,
  used_count: 0,
  expires_at: '2027-01-01T00:00:00Z',
  created_at: now,
  updated_at: now,
};

const flashSales = [{ ...mockFlashSale }];
const vouchers = [{ ...mockVoucher }];

export const resetPromo = () => {
  flashSales.length = 0;
  flashSales.push({ ...mockFlashSale });
  vouchers.length = 0;
  vouchers.push({ ...mockVoucher });
};

export const promoHandlers = [
  http.get(apiUrl('/api/flash-sales'), () => listEnvelope([...flashSales])),
  http.get(apiUrl('/api/flash-sales/:id'), ({ params }) =>
    envelope(
      flashSales.find((f) => f.id === Number(params.id)) ?? mockFlashSale,
    ),
  ),
  http.post(apiUrl('/api/flash-sales'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const sale = {
      ...mockFlashSale,
      ...body,
      variants:
        (body.variants as typeof mockFlashSale.variants) ??
        mockFlashSale.variants,
      id: 2,
    };
    flashSales.push(sale);
    return envelope(sale);
  }),
  http.put(apiUrl('/api/flash-sales/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockFlashSale, ...body, id: Number(params.id) });
  }),
  http.delete(apiUrl('/api/flash-sales/:id'), ({ params }) => {
    const index = flashSales.findIndex((f) => f.id === Number(params.id));
    if (index >= 0) flashSales.splice(index, 1);
    return envelope('deleted');
  }),

  http.get(apiUrl('/api/vouchers'), () => listEnvelope([...vouchers])),
  http.get(apiUrl('/api/vouchers/:id'), ({ params }) =>
    envelope(vouchers.find((v) => v.id === Number(params.id)) ?? mockVoucher),
  ),
  http.post(apiUrl('/api/vouchers'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const voucher = { ...mockVoucher, ...body, id: 9 };
    vouchers.push(voucher);
    return envelope(voucher);
  }),
  http.put(apiUrl('/api/vouchers/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return envelope({ ...mockVoucher, ...body, id: Number(params.id) });
  }),
  http.delete(apiUrl('/api/vouchers/:id'), ({ params }) => {
    const index = vouchers.findIndex((v) => v.id === Number(params.id));
    if (index >= 0) vouchers.splice(index, 1);
    return envelope('deleted');
  }),
];
