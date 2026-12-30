import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import {
  CreateVoucherRequest,
  ListResponse,
  UpdateVoucherRequest,
  Voucher,
} from '@/types/api';

export const getVouchers = (
  params: { cursor?: string; limit?: number; seller_id?: number } = {},
) => apiGet<ListResponse<Voucher>>('/api/vouchers', params);

export function useVouchers({
  sellerId,
  queryConfig,
}: {
  sellerId?: number;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<Voucher>>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['vouchers', { sellerId }],
    queryFn: () => getVouchers({ limit: 50, seller_id: sellerId }),
    ...queryConfig,
  });
}

export const useShopVouchers = (sellerId?: number) =>
  useQuery({
    queryKey: ['vouchers', 'shop', sellerId],
    queryFn: () =>
      apiGet<{ items: Voucher[] }>(`/api/users/${sellerId}/vouchers`),
    enabled: !!sellerId,
  });

export const getVoucher = (id: number | string) =>
  apiGet<Voucher>(`/api/vouchers/${id}`);

export function useVoucher({
  id,
  queryConfig,
}: {
  id: number | string;
  queryConfig?: Omit<UseQueryOptions<Voucher>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['voucher', id],
    queryFn: () => getVoucher(id),
    enabled: !!id,
    ...queryConfig,
  });
}

export const createVoucher = (body: CreateVoucherRequest) =>
  apiPost<Voucher>('/api/vouchers', body);

export function useCreateVoucher({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Voucher, Error, CreateVoucherRequest>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createVoucher,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vouchers'] }),
    ...mutationConfig,
  });
}

export const updateVoucher = (vars: {
  id: number;
  body: UpdateVoucherRequest;
}) => apiPut<Voucher>(`/api/vouchers/${vars.id}`, vars.body);

export function useUpdateVoucher({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Voucher,
      Error,
      { id: number; body: UpdateVoucherRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateVoucher,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['vouchers'] });
      qc.invalidateQueries({ queryKey: ['voucher', vars.id] });
    },
    ...mutationConfig,
  });
}

export const deleteVoucher = (id: number | string) =>
  apiDelete<unknown>(`/api/vouchers/${id}`);

export function useDeleteVoucher({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteVoucher,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['vouchers'] }),
    ...mutationConfig,
  });
}
