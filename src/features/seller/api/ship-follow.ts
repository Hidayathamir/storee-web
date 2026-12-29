import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost } from '@/lib/api-client';
import {
  CreateShipmentRequest,
  ListResponse,
  SellerFollow,
  SellerPublicUser,
  Shipment,
} from '@/types/api';

export const shipOrder = (vars: {
  orderId: number;
  body: CreateShipmentRequest;
}) => apiPost<Shipment>(`/api/orders/${vars.orderId}/shipments`, vars.body);

export function useShipOrder({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Shipment,
      Error,
      { orderId: number; body: CreateShipmentRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: shipOrder,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['order', vars.orderId] });
      qc.invalidateQueries({ queryKey: ['shipment', vars.orderId] });
    },
    ...mutationConfig,
  });
}

export const followSeller = (sellerId: number | string) =>
  apiPost<SellerFollow>(`/api/users/${sellerId}/follow`);

export function useFollowSeller({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<SellerFollow, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: followSeller,
    onSuccess: (_d, sellerId) => {
      qc.invalidateQueries({ queryKey: ['seller-follow-status', sellerId] });
      qc.invalidateQueries({ queryKey: ['seller-followers', sellerId] });
      qc.invalidateQueries({ queryKey: ['shop', sellerId] });
      qc.invalidateQueries({ queryKey: ['seller-following'] });
    },
    ...mutationConfig,
  });
}

export const unfollowSeller = (sellerId: number | string) =>
  apiDelete<unknown>(`/api/users/${sellerId}/follow`);

export function useUnfollowSeller({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: unfollowSeller,
    onSuccess: (_d, sellerId) => {
      qc.invalidateQueries({ queryKey: ['seller-follow-status', sellerId] });
      qc.invalidateQueries({ queryKey: ['seller-followers', sellerId] });
      qc.invalidateQueries({ queryKey: ['shop', sellerId] });
      qc.invalidateQueries({ queryKey: ['seller-following'] });
    },
    ...mutationConfig,
  });
}

export const getFollowStatus = (sellerId: number | string) =>
  apiGet<{ following?: boolean; id?: number }>(
    `/api/users/${sellerId}/follow/status`,
  );

export function useFollowStatus({
  sellerId,
  queryConfig,
}: {
  sellerId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<{ following?: boolean; id?: number }>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['seller-follow-status', sellerId],
    queryFn: () => getFollowStatus(sellerId),
    enabled: !!sellerId,
    ...queryConfig,
  });
}

export const getFollowers = (
  sellerId: number | string,
  params: { cursor?: string; limit?: number } = {},
) =>
  apiGet<ListResponse<SellerPublicUser>>(
    `/api/users/${sellerId}/followers`,
    params,
  );

export function useFollowers({
  sellerId,
  queryConfig,
}: {
  sellerId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<SellerPublicUser>>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['seller-followers', sellerId],
    queryFn: () => getFollowers(sellerId, { limit: 50 }),
    enabled: !!sellerId,
    ...queryConfig,
  });
}

export const getFollowing = (
  userId: number | string,
  params: { cursor?: string; limit?: number } = {},
) =>
  apiGet<ListResponse<SellerPublicUser>>(
    `/api/users/${userId}/following`,
    params,
  );

export function useFollowing({
  userId,
  queryConfig,
}: {
  userId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<SellerPublicUser>>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['seller-following', userId],
    queryFn: () => getFollowing(userId, { limit: 50 }),
    enabled: !!userId,
    ...queryConfig,
  });
}
