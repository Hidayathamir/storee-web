import {
  useInfiniteQuery,
  useQuery,
  UseInfiniteQueryOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiGet } from '@/lib/api-client';
import { ListResponse, Product } from '@/types/api';

type ProductsParams = {
  category_id?: number;
  seller_id?: number;
  status?: string;
  limit?: number;
};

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

export type SearchSort =
  | 'relevance'
  | 'price_asc'
  | 'price_desc'
  | 'newest'
  | 'rating'
  | 'best_selling';

export type SearchParams = {
  q?: string;
  category_id?: number;
  seller_id?: number;
  min_price?: number;
  max_price?: number;
  min_rating?: number;
  in_stock?: boolean;
  sort?: SearchSort;
  limit?: number;
  offset?: number;
};

export type SearchFacets = {
  categories: { category_id: number; count: number }[];
  price_ranges: { from?: number; to?: number; count: number }[];
  min_rating?: number;
};

export type SearchResult = {
  items: Product[];
  total: number;
  limit: number;
  offset: number;
  facets?: SearchFacets;
};
export const searchProducts = (
  params: SearchParams = {},
): Promise<SearchResult> => apiGet('/api/products/_search', params);

export function useSearchProducts({
  params,
  queryConfig,
}: {
  params: SearchParams;
  queryConfig?: Omit<
    UseInfiniteQueryOptions<
      SearchResult,
      Error,
      import('@tanstack/react-query').InfiniteData<SearchResult, number>,
      readonly unknown[],
      number
    >,
    'queryKey' | 'queryFn' | 'initialPageParam' | 'getNextPageParam'
  >;
}) {
  const limit = params.limit ?? 24;
  return useInfiniteQuery({
    queryKey: ['products-search', params],
    queryFn: ({ pageParam }) =>
      searchProducts({ ...params, limit, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const fetched = pages.reduce((n, p) => n + p.items.length, 0);
      return fetched < last.total ? fetched : undefined;
    },
    ...queryConfig,
  });
}
