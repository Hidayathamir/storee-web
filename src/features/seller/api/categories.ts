import {
  useMutation,
  useQueryClient,
  UseMutationOptions,
} from '@tanstack/react-query';

import { apiDelete, apiPost, apiPut } from '@/lib/api-client';
import {
  Category,
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from '@/types/api';

export const createCategory = (body: CreateCategoryRequest) =>
  apiPost<Category>('/api/categories', body);

export function useCreateCategory({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Category, Error, CreateCategoryRequest>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    ...mutationConfig,
  });
}

export const updateCategory = (vars: {
  id: number;
  body: UpdateCategoryRequest;
}) => apiPut<Category>(`/api/categories/${vars.id}`, vars.body);

export function useUpdateCategory({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Category,
      Error,
      { id: number; body: UpdateCategoryRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    ...mutationConfig,
  });
}

export const deleteCategory = (id: number | string) =>
  apiDelete<unknown>(`/api/categories/${id}`);

export function useDeleteCategory({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
    ...mutationConfig,
  });
}
