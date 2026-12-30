import { http } from 'msw';

import type { CartVoucher, Voucher } from '@/types/api';

import { db, findUserByRequest, nextId } from '../db';

import { apiUrl, envelope, errorEnvelope, listEnvelope } from './shared';

const now = '2026-01-01T00:00:00Z';
export const mockFlashSale = {
  id: 1,
  seller_id: 1,
  name: 'Flash Sale Payday',
  starts_at: now,
  ends_at: '2099-01-01T00:00:00Z',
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
  seller_id: 1,
  per_user_limit: 1,
  code: 'HEMAT10',
  discount_type: 'percent',
  discount_value: 10,
  min_spend: 100000,
  usage_limit: 5,
  used_count: 0,
  max_discount: 0,
  starts_at: now,
  expires_at: '2099-01-01T00:00:00Z',
  created_at: now,
  updated_at: now,
};

// The reason the voucher fixture is seeded in seedStore and not here is because resetMockState calls seedStore last, so seeding here would be wiped before unit tests run.
export const resetPromo = () => {
  // The reason the flash fixture is reseeded into the store here is because seedStore also seeds it, so both reset paths converge on the same single fixture sale.
  db.flashSales.clear();
  db.flashSales.set(mockFlashSale.id, { ...mockFlashSale });
};

export function validateVoucherCode(
  code: string,
  subtotal: number,
  shipping = false,
):
  | { ok: true; discount_amount: number; voucher: Voucher }
  | { ok: false; message: string } {
  const voucher = [...db.vouchers.values()].find(
    (v) => v.code.toUpperCase() === code.trim().toUpperCase(),
  );
  if (!voucher) return { ok: false, message: 'voucher not found' };
  if ((voucher.discount_type === 'shipping') !== shipping)
    return {
      ok: false,
      message: `this is ${shipping ? 'not ' : ''}a free shipping voucher`,
    };
  if (
    voucher.expires_at &&
    new Date(voucher.expires_at).getTime() < Date.now()
  ) {
    return { ok: false, message: 'voucher expired' };
  }
  if (voucher.min_spend != null && subtotal < voucher.min_spend) {
    return { ok: false, message: 'voucher minimum spend not met' };
  }
  if (new Date(voucher.starts_at).getTime() > Date.now())
    return { ok: false, message: 'voucher not started' };
  const discount_amount =
    voucher.discount_type === 'percent'
      ? Math.min(
          subtotal,
          voucher.max_discount || Infinity,
          Math.round((subtotal * Number(voucher.discount_value)) / 100),
        )
      : Math.min(subtotal, Number(voucher.discount_value) || 0);
  return { ok: true, discount_amount, voucher };
}

export const cartVouchers = (subtotal: number): CartVoucher[] =>
  [...db.vouchers.values()]
    .map((voucher) => {
      const result = validateVoucherCode(
        voucher.code,
        subtotal,
        voucher.discount_type === 'shipping',
      );
      return result.ok
        ? { ...voucher, saving: result.discount_amount, reason: '' }
        : { ...voucher, saving: 0, reason: result.message };
    })
    .filter(
      (voucher) =>
        !['voucher expired', 'voucher not started'].includes(voucher.reason),
    )
    .sort((a, b) => b.saving - a.saving);

export const promoHandlers = [
  // The reason flash sales live in the shared store is because product detail must expose an active sale's price for seeded variants, so creates by e2e seeding must be visible to catalog reads.
  http.get(apiUrl('/api/flash-sales'), () =>
    listEnvelope([...db.flashSales.values()]),
  ),
  http.get(apiUrl('/api/flash-sales/:id'), ({ params }) => {
    const sale = db.flashSales.get(Number(params.id));
    if (!sale) return errorEnvelope('flash sale not found', 404);
    return envelope(sale);
  }),
  http.post(apiUrl('/api/flash-sales'), async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      starts_at?: string;
      ends_at?: string;
      variants?: {
        variant_id: number;
        flash_price: number;
        flash_stock: number;
      }[];
    };
    if (
      body.starts_at &&
      body.ends_at &&
      new Date(body.ends_at).getTime() <= new Date(body.starts_at).getTime()
    ) {
      return errorEnvelope('flash sale window invalid', 400);
    }
    if (new Date(String(body.ends_at)).getTime() <= Date.now())
      return errorEnvelope('the flash sale must end in the future', 400);
    const chosen = (body.variants ?? []).map((v) => Number(v.variant_id));
    const isTaken = [...db.flashSales.values()].some(
      (sale) =>
        sale.starts_at < String(body.ends_at) &&
        sale.ends_at > String(body.starts_at) &&
        sale.variants.some((v) => chosen.includes(v.variant_id)),
    );
    if (isTaken)
      return errorEnvelope(
        'a product is in another flash sale at this time',
        409,
      );
    for (const v of body.variants ?? []) {
      if (Number(v.flash_stock) < 0)
        return errorEnvelope('flash_stock must not be negative', 400);
    }
    const stamp = new Date().toISOString();
    const id = nextId('flashSales');
    const sale = {
      id,
      seller_id: findUserByRequest(request)?.id ?? null,
      name: String(body.name ?? ''),
      starts_at: String(body.starts_at ?? stamp),
      ends_at: String(body.ends_at ?? stamp),
      variants: (body.variants ?? []).map((v) => ({
        id: nextId('flashSaleVariants'),
        flash_sale_id: id,
        variant_id: Number(v.variant_id),
        flash_price: Number(v.flash_price),
        flash_stock: Number(v.flash_stock),
        flash_used: 0,
        created_at: stamp,
        updated_at: stamp,
      })),
      created_at: stamp,
      updated_at: stamp,
    };
    db.flashSales.set(id, sale);
    return envelope(sale);
  }),
  http.put(apiUrl('/api/flash-sales/:id'), async ({ request, params }) => {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const existing = db.flashSales.get(Number(params.id));
    if (!existing) return errorEnvelope('flash sale not found', 404);
    const updated = {
      ...existing,
      name: body.name === undefined ? existing.name : String(body.name),
      starts_at:
        body.starts_at === undefined
          ? existing.starts_at
          : String(body.starts_at),
      ends_at:
        body.ends_at === undefined ? existing.ends_at : String(body.ends_at),
      variants:
        body.variants === undefined
          ? existing.variants
          : (
              (body.variants as {
                variant_id: number;
                flash_price: number;
                flash_stock: number;
              }[]) ?? []
            ).map((v) => ({
              id: nextId('flashSaleVariants'),
              flash_sale_id: existing.id,
              variant_id: Number(v.variant_id),
              flash_price: Number(v.flash_price),
              flash_stock: Number(v.flash_stock),
              flash_used: 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })),
      updated_at: new Date().toISOString(),
    };
    if (
      new Date(updated.ends_at).getTime() <=
      new Date(updated.starts_at).getTime()
    ) {
      return errorEnvelope('flash sale window invalid', 400);
    }
    db.flashSales.set(updated.id, updated);
    return envelope(updated);
  }),
  http.delete(apiUrl('/api/flash-sales/:id'), ({ params }) => {
    db.flashSales.delete(Number(params.id));
    return envelope('deleted');
  }),
  // The reason vouchers live in the shared store is because checkout preview and order creation must validate codes created moments earlier by e2e seeding, so a static sample list would never match.
  http.get(apiUrl('/api/vouchers'), ({ request }) => {
    const sellerId = new URL(request.url).searchParams.get('seller_id');
    return listEnvelope(
      [...db.vouchers.values()].filter(
        (v) => !sellerId || v.seller_id === Number(sellerId),
      ),
    );
  }),
  http.get(apiUrl('/api/users/:id/vouchers'), ({ params }) =>
    listEnvelope(
      [...db.vouchers.values()].filter(
        (v) =>
          v.seller_id === Number(params.id) &&
          new Date(v.starts_at).getTime() <= Date.now() &&
          new Date(v.expires_at).getTime() > Date.now(),
      ),
    ),
  ),
  http.get(apiUrl('/api/vouchers/:id'), ({ params }) => {
    const voucher = db.vouchers.get(Number(params.id));
    if (!voucher) return errorEnvelope('voucher not found', 404);
    return envelope(voucher);
  }),
  http.post(apiUrl('/api/vouchers'), async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const owner = findUserByRequest(request);
    if (body.discount_type === 'shipping' && !owner?.is_admin)
      return errorEnvelope(
        'only an admin can make a free shipping voucher',
        403,
      );
    if (new Date(String(body.expires_at)).getTime() <= Date.now())
      return errorEnvelope('the voucher must end in the future', 400);
    const isTaken = [...db.vouchers.values()].some(
      (v) => v.code === String(body.code).toUpperCase(),
    );
    if (isTaken) return errorEnvelope('voucher code is taken', 409);
    const stamp = new Date().toISOString();
    const voucher: Voucher = {
      id: nextId('vouchers'),
      seller_id: owner && !owner.is_admin ? owner.id : null,
      per_user_limit: Number(body.per_user_limit ?? 1),
      code: String(body.code ?? '').toUpperCase(),
      discount_type: String(body.discount_type ?? 'percent'),
      discount_value: Number(body.discount_value ?? 0),
      min_spend: Number(body.min_spend ?? 0),
      usage_limit: Number(body.usage_limit ?? 0),
      used_count: 0,
      max_discount: Number(body.max_discount ?? 0),
      starts_at: String(body.starts_at ?? stamp),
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
      max_discount: Number(body.max_discount ?? 0),
      starts_at: String(body.starts_at ?? existing.starts_at),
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
