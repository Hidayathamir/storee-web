import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import { Cart, CartItem, CartPreview } from '@/types/api';

export const getCart = (): Promise<Cart> => apiGet('/api/cart');
export function useCart({
  queryConfig,
}: { queryConfig?: Omit<UseQueryOptions<Cart>, 'queryKey' | 'queryFn'> } = {}) {
  return useQuery({ queryKey: ['cart'], queryFn: getCart, ...queryConfig });
}

export const addCartItem = (body: { variant_id: number; quantity?: number }) =>
  apiPost<CartItem>('/api/cart/items', body);
export function useAddCartItem({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      CartItem,
      Error,
      { variant_id: number; quantity?: number }
    >,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addCartItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
    ...mutationConfig,
  });
}

export const updateCartItem = (vars: { id: number; quantity: number }) =>
  apiPut<CartItem>(`/api/cart/items/${vars.id}`, { quantity: vars.quantity });
export function useUpdateCartItem({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<CartItem, Error, { id: number; quantity: number }>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateCartItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
    ...mutationConfig,
  });
}

export const removeCartItem = (id: number) =>
  apiDelete<unknown>(`/api/cart/items/${id}`);
export function useRemoveCartItem({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeCartItem,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
    ...mutationConfig,
  });
}

export const previewCart = (voucher_code?: string) =>
  apiPost<CartPreview>('/api/cart/preview', {
    voucher_code: voucher_code ?? '',
  });
export function useCartPreview({
  voucherCode,
  queryConfig,
}: {
  voucherCode?: string;
  queryConfig?: Omit<UseQueryOptions<CartPreview>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['cart-preview', voucherCode ?? ''],
    queryFn: () => previewCart(voucherCode),
    ...queryConfig,
  });
}
