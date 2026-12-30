import { ProductVariant } from '@/types/api';

// The reason the SKU is only the last choice is because it is a code for the seller, but without options it is the only difference that a person can see.
export const variantName = (variant: ProductVariant, isOnly: boolean) =>
  variant.options?.map((o) => o.value).join(', ') ||
  (isOnly ? 'Standard' : variant.sku);
