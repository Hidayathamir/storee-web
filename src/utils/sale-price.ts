import { ProductVariant } from '@/types/api';

type Priced = { price?: number | null; variants?: ProductVariant[] };

export const percentOff = (before: number, now: number) =>
  before > now ? Math.round(((before - now) / before) * 100) : 0;

export const salePrice = ({ price, variants = [] }: Priced) => {
  const sale = variants
    .filter((v) => v.flash_sale_price != null && v.flash_sale_price > 0)
    .sort((a, b) => a.flash_sale_price! - b.flash_sale_price!)[0];
  const now = sale?.flash_sale_price ?? price;
  const before = sale?.price ?? price;
  const percent = now != null && before != null ? percentOff(before, now) : 0;
  return { now, before: percent > 0 ? before : undefined, percent };
};
