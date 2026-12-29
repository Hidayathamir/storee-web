import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  UseInfiniteQueryOptions,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiGet, apiPost } from '@/lib/api-client';
import { Checkout, ListResponse, Order, Payment, Shipment } from '@/types/api';

export type OrdersParams = {
  cursor?: string;
  limit?: number;
  seller_id?: number;
  status?: string;
};

export const getOrders = (params: OrdersParams = {}) =>
  apiGet<ListResponse<Order>>('/api/orders', params);
// The reason params are part of the query key is because the same hook serves the buyer list and the seller list, and their caches must not mix.
export function useOrders({
  params = {},
  queryConfig,
}: {
  params?: Omit<OrdersParams, 'cursor'>;
  queryConfig?: Omit<
    UseInfiniteQueryOptions<
      ListResponse<Order>,
      Error,
      import('@tanstack/react-query').InfiniteData<ListResponse<Order>, string>,
      (string | Omit<OrdersParams, 'cursor'>)[],
      string
    >,
    'queryKey' | 'queryFn' | 'initialPageParam' | 'getNextPageParam'
  >;
} = {}) {
  return useInfiniteQuery({
    queryKey: ['orders', params],
    queryFn: ({ pageParam }) =>
      getOrders({ limit: 50, cursor: pageParam || undefined, ...params }),
    initialPageParam: '',
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
    ...queryConfig,
  });
}

export const getOrder = (id: number | string) =>
  apiGet<Order>(`/api/orders/${id}`);
export function useOrder({
  id,
  queryConfig,
}: {
  id: number | string;
  queryConfig?: Omit<UseQueryOptions<Order>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => getOrder(id),
    enabled: !!id,
    ...queryConfig,
  });
}

export const createOrder = (body: {
  address_id: number;
  voucher_code?: string;
}) => apiPost<Checkout>('/api/orders', body);
export function useCreateOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Checkout,
      Error,
      { address_id: number; voucher_code?: string }
    >,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
    },
    ...mutationConfig,
  });
}

export const payOrder = (vars: { id: number; method?: string }) =>
  apiPost<Payment>(`/api/orders/${vars.id}/pay`, {
    method: vars.method ?? 'mock_card',
  });
export const confirmPayment = (vars: { id: number; token: string }) =>
  apiPost<Payment>(
    `/api/payments/${vars.id}/confirm?token=${encodeURIComponent(vars.token)}`,
    {},
  );
export function usePayOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Payment, Error, { id: number; method?: string }>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: payOrder,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['order'] }),
    ...mutationConfig,
  });
}

export const cancelOrder = (id: number | string) =>
  apiPost<Order>(`/api/orders/${id}/cancel`, {});
export function useCancelOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Order, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: cancelOrder,
    // The reason every order is refreshed is because a cancel also cancels the other orders of the checkout, and a failure means that the page is old.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
    },
    ...mutationConfig,
  });
}

export const completeOrder = (id: number | string) =>
  apiPost<Order>(`/api/orders/${id}/complete`, {});
export function useCompleteOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Order, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: completeOrder,
    onSuccess: (_d, id) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
    ...mutationConfig,
  });
}

export const getShipment = (orderId: number | string) =>
  apiGet<Shipment>(`/api/orders/${orderId}/shipment`);
export function useShipment({
  orderId,
  queryConfig,
}: {
  orderId: number | string;
  queryConfig?: Omit<UseQueryOptions<Shipment>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['shipment', orderId],
    queryFn: () => getShipment(orderId),
    enabled: !!orderId,
    ...queryConfig,
  });
}
