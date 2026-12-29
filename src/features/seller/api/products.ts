import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import {
  CreateProductRequest,
  CreateProductVariantRequest,
  ListResponse,
  Product,
  ProductVariant,
  UpdateProductRequest,
  UpdateProductVariantRequest,
} from '@/types/api';

const invalidateProducts = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['products'] });
  qc.invalidateQueries({ queryKey: ['products-search'] });
  qc.invalidateQueries({ queryKey: ['product'] });
  qc.invalidateQueries({ queryKey: ['product-variants'] });
};

export const createProduct = (body: CreateProductRequest) =>
  apiPost<Product>('/api/products', body);

export function useCreateProduct({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Product, Error, CreateProductRequest>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createProduct,
    onSuccess: () => invalidateProducts(qc),
    ...mutationConfig,
  });
}

export const updateProduct = (vars: {
  id: number;
  body: UpdateProductRequest;
}) => apiPut<Product>(`/api/products/${vars.id}`, vars.body);

export function useUpdateProduct({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      Product,
      Error,
      { id: number; body: UpdateProductRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateProduct,
    onSuccess: (_d, vars) => {
      invalidateProducts(qc);
      qc.invalidateQueries({ queryKey: ['product', vars.id] });
    },
    ...mutationConfig,
  });
}

export const deleteProduct = (id: number | string) =>
  apiDelete<unknown>(`/api/products/${id}`);

export function useDeleteProduct({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteProduct,
    onSuccess: () => invalidateProducts(qc),
    ...mutationConfig,
  });
}

export const createVariant = (vars: {
  productId: number;
  body: CreateProductVariantRequest;
}) =>
  apiPost<ProductVariant>(
    `/api/products/${vars.productId}/variants`,
    vars.body,
  );

export function useCreateVariant({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      ProductVariant,
      Error,
      { productId: number; body: CreateProductVariantRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createVariant,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['product', vars.productId] });
      invalidateProducts(qc);
    },
    ...mutationConfig,
  });
}

export const updateVariant = (vars: {
  id: number;
  body: UpdateProductVariantRequest;
}) => apiPut<ProductVariant>(`/api/variants/${vars.id}`, vars.body);

export function useUpdateVariant({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<
      ProductVariant,
      Error,
      { id: number; body: UpdateProductVariantRequest }
    >,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateVariant,
    // The reason a failure also refreshes is because a 409 means that the stock on screen is old.
    onSettled: () => invalidateProducts(qc),
    ...mutationConfig,
  });
}

export const deleteVariant = (id: number | string) =>
  apiDelete<unknown>(`/api/variants/${id}`);

export function useDeleteVariant({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, number | string>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteVariant,
    onSuccess: () => invalidateProducts(qc),
    ...mutationConfig,
  });
}

export const uploadProductImage = (vars: { productId: number; file: File }) => {
  const form = new FormData();
  form.append('file', vars.file);
  return apiPost<Product>(`/api/products/${vars.productId}/images`, form);
};

export function useUploadProductImage({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Product, Error, { productId: number; file: File }>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: uploadProductImage,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['product', vars.productId] });
      invalidateProducts(qc);
    },
    ...mutationConfig,
  });
}

export const deleteProductImage = (vars: {
  productId: number;
  imageUrl: string;
}) =>
  apiDelete<Product>(`/api/products/${vars.productId}/images`, {
    image_url: vars.imageUrl,
  });

export function useDeleteProductImage({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Product, Error, { productId: number; imageUrl: string }>,
    'mutationFn'
  >;
} = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteProductImage,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['product', vars.productId] });
      invalidateProducts(qc);
    },
    ...mutationConfig,
  });
}

export const reindexProducts = () =>
  apiPost<{ indexed: number }>('/api/products/_reindex', {});

export function useReindexProducts({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<{ indexed: number }, Error, void>,
    'mutationFn'
  >;
} = {}) {
  return useMutation({ mutationFn: reindexProducts, ...mutationConfig });
}

export const getProductVariants = (
  productId: number | string,
  params: { cursor?: string; limit?: number } = {},
) =>
  apiGet<ListResponse<ProductVariant>>(
    `/api/products/${productId}/variants`,
    params,
  );

// The reason this hook exists is because the product list endpoint returns empty variant arrays, so seller variant management must read from the variants endpoint.
export function useProductVariants({
  productId,
  queryConfig,
}: {
  productId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<ProductVariant>, Error>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['product-variants', productId],
    queryFn: () => getProductVariants(productId, { limit: 50 }),
    ...queryConfig,
  });
}
