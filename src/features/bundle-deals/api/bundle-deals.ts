import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import { BundleDeal } from '@/types/api';

type BundleDealList = { items: BundleDeal[] };

export const dealText = (deal: Pick<BundleDeal, 'min_quantity' | 'percent'>) =>
  `Buy ${deal.min_quantity} or more, get ${deal.percent}% off`;

export const useBundleDeals = () =>
  useQuery({
    queryKey: ['bundle-deals', 'own'],
    queryFn: () => apiGet<BundleDealList>('/api/bundle-deals'),
  });

export const useProductBundleDeals = (productId: number) =>
  useQuery({
    queryKey: ['bundle-deals', 'product', productId],
    queryFn: () =>
      apiGet<BundleDealList>(`/api/products/${productId}/bundle-deals`),
    enabled: productId > 0,
  });

export type BundleDealBody = {
  name: string;
  min_quantity: number;
  percent: number;
  starts_at: string;
  ends_at: string;
  product_ids: number[];
};

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['bundle-deals'] });
};

export const useCreateBundleDeal = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: BundleDealBody) => apiPost('/api/bundle-deals', body),
    onSuccess: () => void refresh(),
  });
};

export const useUpdateBundleDeal = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, body }: { id: number; body: BundleDealBody }) =>
      apiPut(`/api/bundle-deals/${id}`, body),
    onSuccess: () => void refresh(),
  });
};

export const useDeleteBundleDeal = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => apiDelete(`/api/bundle-deals/${id}`),
    onSuccess: () => void refresh(),
  });
};
