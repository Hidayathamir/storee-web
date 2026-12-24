import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import { Address, CreateAddressRequest } from '@/types/api';

export const getAddresses = (): Promise<Address[]> => apiGet('/api/addresses');
export function useAddresses({
  queryConfig,
}: {
  queryConfig?: Omit<UseQueryOptions<Address[]>, 'queryKey' | 'queryFn'>;
} = {}) {
  return useQuery({
    queryKey: ['addresses'],
    queryFn: getAddresses,
    ...queryConfig,
  });
}

export const createAddress = (body: CreateAddressRequest) =>
  apiPost<Address>('/api/addresses', body);
export function useCreateAddress({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Address, Error, CreateAddressRequest>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
    ...mutationConfig,
  });
}

export const updateAddress = (vars: {
  id: number;
  body: CreateAddressRequest;
}) => apiPut<Address>(`/api/addresses/${vars.id}`, vars.body);
export function useUpdateAddress({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Address,
      Error,
      { id: number; body: CreateAddressRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
    ...mutationConfig,
  });
}

export const deleteAddress = (id: number) =>
  apiDelete<unknown>(`/api/addresses/${id}`);
export function useDeleteAddress({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
    ...mutationConfig,
  });
}

export const setDefaultAddress = (id: number) =>
  apiPut<Address>(`/api/addresses/${id}/default`);
export function useSetDefaultAddress({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Address, Error, number>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setDefaultAddress,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
    ...mutationConfig,
  });
}
