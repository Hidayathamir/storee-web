import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { apiGet, apiPost } from '@/lib/api-client';
import { Product } from '@/types/api';

type Picks = { items: Product[] };

export const useOnSaleProducts = () =>
  useQuery({
    queryKey: ['product-picks', 'on-sale'],
    queryFn: () => apiGet<Picks>('/api/products', { on_sale: true, limit: 12 }),
  });

export const useRecommendedProducts = (productId?: number) =>
  useQuery({
    queryKey: ['product-picks', 'recommended', productId ?? null],
    queryFn: () =>
      apiGet<Picks>('/api/products/_recommended', { product_id: productId }),
  });

export const useViewedProducts = (enabled: boolean) =>
  useQuery({
    queryKey: ['product-picks', 'viewed'],
    queryFn: () => apiGet<Picks>('/api/products/_viewed'),
    enabled,
  });

export const useRecordView = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (productId: number) =>
      apiPost(`/api/products/${productId}/views`, {}),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['product-picks'] }),
  });
};
