import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost } from '@/lib/api-client';
import { ListResponse, WishlistItem } from '@/types/api';

export const getWishlist = (params: { cursor?: string; limit?: number } = {}) =>
  apiGet<ListResponse<WishlistItem>>('/api/wishlist', params);
export function useWishlist({
  queryConfig,
}: {
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<WishlistItem>>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['wishlist'],
    queryFn: () => getWishlist({ limit: 50 }),
    ...queryConfig,
  });
}

export const getWishlistStatus = (productId: number | string) =>
  apiGet<{ wishlisted?: boolean; id?: number }>(
    `/api/products/${productId}/wishlist/status`,
  );
export function useWishlistStatus({
  productId,
  queryConfig,
}: {
  productId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<{ wishlisted?: boolean; id?: number }>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['wishlist-status', productId],
    queryFn: () => getWishlistStatus(productId),
    enabled: !!productId,
    ...queryConfig,
  });
}

export const addToWishlist = (productId: number | string) =>
  apiPost<WishlistItem>(`/api/products/${productId}/wishlist`);
export const removeFromWishlist = (productId: number | string) =>
  apiDelete<unknown>(`/api/products/${productId}/wishlist`);

export function useAddToWishlist({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<WishlistItem, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addToWishlist,
    onSuccess: (_d, productId) => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({
        queryKey: ['wishlist-status', productId],
      });
    },
    ...mutationConfig,
  });
}
export function useRemoveFromWishlist({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeFromWishlist,
    onSuccess: (_d, productId) => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({
        queryKey: ['wishlist-status', productId],
      });
    },
    ...mutationConfig,
  });
}
