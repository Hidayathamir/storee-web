import {
  useInfiniteQuery,
  useQuery,
  UseInfiniteQueryOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiGet } from '@/lib/api-client';
import { ListResponse, Product } from '@/types/api';

type ProductsParams = { category_id?: number; status?: string; limit?: number };

export const getProducts = (
  params: ProductsParams & { cursor?: string } = {},
): Promise<ListResponse<Product>> => apiGet('/api/products', params);

export function useProducts({
  params = {},
  queryConfig,
}: {
  params?: ProductsParams;
  queryConfig?: Omit<
    UseInfiniteQueryOptions<ListResponse<Product>>,
    'queryKey' | 'queryFn' | 'initialPageParam' | 'getNextPageParam'
  >;
}) {
  return useInfiniteQuery({
    queryKey: ['products', params],
    queryFn: ({ pageParam }) =>
      getProducts({ ...params, cursor: pageParam as string | undefined }),
    initialPageParam: '' as string,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
    ...queryConfig,
  });
}

export const getProduct = (id: number | string): Promise<Product> =>
  apiGet(`/api/products/${id}`);

export function useProduct({
  id,
  queryConfig,
}: {
  id: number | string;
  queryConfig?: Omit<UseQueryOptions<Product>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['product', id],
    queryFn: () => getProduct(id),
    enabled: !!id,
    ...queryConfig,
  });
}

export type SearchResult = {
  items: Product[];
  total: number;
  limit: number;
  offset: number;
};
export const searchProducts = (params: {
  q?: string;
  category_id?: number;
  limit?: number;
  offset?: number;
}): Promise<SearchResult> => apiGet('/api/products/_search', params);

export function useSearchProducts({
  params,
  queryConfig,
}: {
  params: { q?: string; category_id?: number; limit?: number; offset?: number };
  queryConfig?: Omit<UseQueryOptions<SearchResult>, 'queryKey' | 'queryFn'>;
}) {
  return useQuery({
    queryKey: ['products-search', params],
    queryFn: () => searchProducts(params),
    ...queryConfig,
  });
}
