import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import {
  CreateFlashSaleRequest,
  FlashSale,
  ListResponse,
  UpdateFlashSaleRequest,
} from '@/types/api';

export const getFlashSales = (
  params: { cursor?: string; limit?: number; seller_id?: number } = {},
) => apiGet<ListResponse<FlashSale>>('/api/flash-sales', params);

export function useFlashSales({
  sellerId,
  queryConfig,
}: {
  sellerId?: number;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<FlashSale>>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['flash-sales', { sellerId }],
    queryFn: () => getFlashSales({ limit: 50, seller_id: sellerId }),
    ...queryConfig,
  });
}

export const getFlashSale = (id: number | string) =>
  apiGet<FlashSale>(`/api/flash-sales/${id}`);

export function useFlashSale({
  id,
  queryConfig,
}: {
  id: number | string;
  queryConfig?: Omit<UseQueryOptions<FlashSale>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['flash-sale', id],
    queryFn: () => getFlashSale(id),
    enabled: !!id,
    ...queryConfig,
  });
}

export const createFlashSale = (body: CreateFlashSaleRequest) =>
  apiPost<FlashSale>('/api/flash-sales', body);

export function useCreateFlashSale({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<FlashSale, Error, CreateFlashSaleRequest>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createFlashSale,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['flash-sales'] }),
    ...mutationConfig,
  });
}

export const updateFlashSale = (vars: {
  id: number;
  body: UpdateFlashSaleRequest;
}) => apiPut<FlashSale>(`/api/flash-sales/${vars.id}`, vars.body);

export function useUpdateFlashSale({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      FlashSale,
      Error,
      { id: number; body: UpdateFlashSaleRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateFlashSale,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['flash-sales'] });
      qc.invalidateQueries({ queryKey: ['flash-sale', vars.id] });
    },
    ...mutationConfig,
  });
}

export const deleteFlashSale = (id: number | string) =>
  apiDelete<unknown>(`/api/flash-sales/${id}`);

export function useDeleteFlashSale({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteFlashSale,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['flash-sales'] }),
    ...mutationConfig,
  });
}
