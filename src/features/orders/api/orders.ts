import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiGet, apiPost } from '@/lib/api-client';
import { ListResponse, Order, Payment, Shipment } from '@/types/api';

export const getOrders = (params: { cursor?: string; limit?: number } = {}) =>
  apiGet<ListResponse<Order>>('/api/orders', params);
export function useOrders({
  queryConfig,
}: {
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<Order>>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['orders'],
    queryFn: () => getOrders({ limit: 50 }),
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
}) => apiPost<Order>('/api/orders', body);
export function useCreateOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Order,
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
    onSuccess: (_d, vars) =>
      queryClient.invalidateQueries({ queryKey: ['order', vars.id] }),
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
    onSuccess: (_d, id) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', id] });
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
