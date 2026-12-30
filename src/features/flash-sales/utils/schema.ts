import { z } from 'zod';

import { formatPrice } from '@/utils/format';

export type VariantInfo = {
  name: string;
  price: number;
  stock: number;
  image?: string;
};

const period = {
  name: z.string().trim().min(1, 'Required').max(255),
  starts_at: z.string().min(1, 'Required'),
  ends_at: z.string().min(1, 'Required'),
};

type Period = { starts_at: string; ends_at: string };

const checkPeriod = (v: Period, ctx: z.RefinementCtx) => {
  const message =
    v.ends_at <= v.starts_at
      ? 'The sale must end after it starts'
      : new Date(v.ends_at) <= new Date()
        ? 'The sale must end in the future'
        : undefined;
  if (v.ends_at && message)
    ctx.addIssue({ code: 'custom', path: ['ends_at'], message });
};

export const flashSalePeriodSchema = z.object(period).superRefine(checkPeriod);

// The reason the prices and the stock are an argument is because the seller must see at the field what is wrong, not after the server refuses it.
export const flashSaleSchema = (variantMap: Map<number, VariantInfo>) =>
  z
    .object({
      ...period,
      variants: z
        .array(
          z.object({
            variant_id: z
              .union([z.string(), z.number()])
              .refine((id) => Number(id) > 0, 'Choose a product')
              .transform(Number),
            flash_price: z.coerce.number<number | string>().int().min(1),
            flash_stock: z.coerce.number<number | string>().int().min(1),
          }),
        )
        .min(1),
    })
    .superRefine(checkPeriod)
    .superRefine((v, ctx) => {
      v.variants.forEach((item, i) => {
        const info = variantMap.get(item.variant_id);
        if (info && item.flash_price >= info.price)
          ctx.addIssue({
            code: 'custom',
            path: ['variants', i, 'flash_price'],
            message: `Use less than the normal price of ${formatPrice(info.price)}`,
          });
        if (info && item.flash_stock > info.stock)
          ctx.addIssue({
            code: 'custom',
            path: ['variants', i, 'flash_stock'],
            message: `Only ${info.stock} are in stock`,
          });
      });
    });

export type FlashSaleInput = z.input<ReturnType<typeof flashSaleSchema>>;
export type FlashSaleOutput = z.output<ReturnType<typeof flashSaleSchema>>;
