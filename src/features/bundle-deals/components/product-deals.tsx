import { ProductRow } from '@/features/products/components/product-row';

import { dealText, useProductBundleDeals } from '../api/bundle-deals';

type ProductDealsProps = { productId: number };

export const DealBadge = ({ productId }: ProductDealsProps) => {
  const deal = useProductBundleDeals(productId).data?.items[0];
  if (!deal) return null;
  return (
    <p className="w-fit rounded border border-primary px-2 py-1 text-sm font-medium text-primary">
      {dealText(deal)}
    </p>
  );
};

export const DealProducts = ({ productId }: ProductDealsProps) => {
  const deal = useProductBundleDeals(productId).data?.items[0];
  if (!deal) return null;
  const items = deal.products.filter((product) => product.id !== productId);
  return (
    <ProductRow
      title={`${dealText(deal)}: more from this deal`}
      query={{ data: { items }, isLoading: false }}
    />
  );
};
