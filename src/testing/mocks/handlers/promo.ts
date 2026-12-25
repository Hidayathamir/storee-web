import { http } from 'msw';

import type { Voucher } from '@/types/api';

import { db, findUserByRequest, nextId } from '../db';

import { apiUrl, envelope, errorEnvelope, listEnvelope } from './shared';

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

// The reason the voucher fixture is seeded in seedStore and not here is because resetMockState calls seedStore last, so seeding here would be wiped before unit tests run.
export const resetPromo = () => {
  flashSales.length = 0;
  flashSales.push({ ...mockFlashSale });
};

export function validateVoucherCode(
  code: string,
  subtotal: number,
):
  | { ok: true; discount_amount: number; voucher: Voucher }
  | { ok: false; message: string } {
  const voucher = [...db.vouchers.values()].find(
    (v) => v.code.toUpperCase() === code.trim().toUpperCase(),
  );
  if (!voucher) return { ok: false, message: 'voucher not found' };
  if (
    voucher.expires_at &&
    new Date(voucher.expires_at).getTime() < Date.now()
  ) {
    return { ok: false, message: 'voucher expired' };
  }
  if (voucher.min_spend != null && subtotal < voucher.min_spend) {
    return { ok: false, message: 'voucher minimum spend not met' };
  }
  const discount_amount =
    voucher.discount_type === 'percent'
      ? Math.min(
          subtotal,
          Math.round((subtotal * Number(voucher.discount_value)) / 100),
        )
      : Math.min(subtotal, Number(voucher.discount_value) || 0);
  return { ok: true, discount_amount, voucher };
}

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
  // The reason vouchers live in the shared store is because checkout preview and order creation must validate codes created moments earlier by e2e seeding, so a static sample list would never match.
  http.get(apiUrl('/api/vouchers'), ({ request }) => {
    const user = findUserByRequest(request);
    void user;
    return listEnvelope([...db.vouchers.values()]);
  }),
  http.get(apiUrl('/api/vouchers/:id'), ({ params }) => {
    const voucher = db.vouchers.get(Number(params.id));
    if (!voucher) return errorEnvelope('voucher not found', 404);
    return envelope(voucher);
  }),
  http.post(apiUrl('/api/vouchers'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const stamp = new Date().toISOString();
    const voucher: Voucher = {
      id: nextId('vouchers'),
      code: String(body.code ?? ''),
      discount_type: String(body.discount_type ?? 'percent'),
      discount_value: Number(body.discount_value ?? 0),
      min_spend: Number(body.min_spend ?? 0),
      usage_limit: Number(body.usage_limit ?? 0),
      used_count: 0,
      expires_at: String(body.expires_at ?? stamp),
      created_at: stamp,
      updated_at: stamp,
    };
    db.vouchers.set(voucher.id, voucher);
    return envelope(voucher);
  }),
  http.put(apiUrl('/api/vouchers/:id'), async ({ request, params }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const existing = db.vouchers.get(Number(params.id));
    if (!existing) return errorEnvelope('voucher not found', 404);
    const updated: Voucher = {
      ...existing,
      code: body.code === undefined ? existing.code : String(body.code),
      discount_type:
        body.discount_type === undefined
          ? existing.discount_type
          : String(body.discount_type),
      discount_value:
        body.discount_value === undefined
          ? existing.discount_value
          : Number(body.discount_value),
      min_spend:
        body.min_spend === undefined
          ? existing.min_spend
          : Number(body.min_spend),
      usage_limit:
        body.usage_limit === undefined
          ? existing.usage_limit
          : Number(body.usage_limit),
      expires_at:
        body.expires_at === undefined
          ? existing.expires_at
          : String(body.expires_at),
      updated_at: new Date().toISOString(),
    };
    db.vouchers.set(updated.id, updated);
    return envelope(updated);
  }),
  http.delete(apiUrl('/api/vouchers/:id'), ({ params }) => {
    db.vouchers.delete(Number(params.id));
    return envelope('deleted');
  }),
];
