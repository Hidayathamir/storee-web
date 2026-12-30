import { ProductVariant } from '@/types/api';

// The reason the SKU is only the last choice is because it is a code for the seller, but between several variants without options it is the only difference that a person can see.
export const variantName = (variant: ProductVariant, all: ProductVariant[]) =>
  variant.options?.map((o) => o.value).join(', ') ||
  (all.filter((v) => !v.options?.length).length === 1
    ? 'Standard'
    : variant.sku);
