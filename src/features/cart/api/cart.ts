import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import {
  Cart,
  CartItem,
  CartPreview,
  CartVoucher,
  ShippingChoice,
} from '@/types/api';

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
    // The reason the changes wait for each other is because two quick clicks could otherwise arrive in the wrong order.
    scope: { id: 'cart-quantity' },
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

export const previewCart = (body: {
  voucher_code: string;
  shipping_voucher_code: string;
  address_id?: number;
  shipping: ShippingChoice[];
  item_ids: number[];
}) => apiPost<CartPreview>('/api/cart/preview', body);
export function useCartPreview({
  voucherCode = '',
  shippingVoucherCode = '',
  addressId,
  shipping = [],
  itemIds,
  queryConfig,
}: {
  voucherCode?: string;
  shippingVoucherCode?: string;
  addressId?: number;
  shipping?: ShippingChoice[];
  itemIds: number[];
  queryConfig?: Omit<UseQueryOptions<CartPreview>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: [
      'cart-preview',
      voucherCode,
      shippingVoucherCode,
      addressId,
      shipping,
      itemIds,
    ],
    queryFn: () =>
      previewCart({
        voucher_code: voucherCode,
        shipping_voucher_code: shippingVoucherCode,
        address_id: addressId,
        shipping,
        item_ids: itemIds,
      }),
    // The reason the preview is never fresh is because a change in the cart changes the price without a change of this key.
    staleTime: 0,
    ...queryConfig,
  });
}

export const useCartVouchers = (itemIds: number[]) =>
  useQuery({
    queryKey: ['cart-vouchers', itemIds],
    queryFn: () =>
      apiGet<{ items: CartVoucher[] }>('/api/cart/vouchers', {
        item_ids: itemIds.join(','),
      }),
    // The reason this is never fresh is because a change in the cart changes what each voucher saves.
    staleTime: 0,
    enabled: itemIds.length > 0,
  });
