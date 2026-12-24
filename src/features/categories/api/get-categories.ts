import { useQuery, UseQueryOptions } from '@tanstack/react-query';

import { apiGet } from '@/lib/api-client';
import { Category } from '@/types/api';

export const getCategories = (): Promise<Category[]> =>
  apiGet('/api/categories');
export function useCategories({
  queryConfig,
}: {
  queryConfig?: Omit<UseQueryOptions<Category[]>, 'queryKey' | 'queryFn'>;
} = {}) {
  return useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
    ...queryConfig,
  });
}
export const flattenCategories = (cats: Category[] = []): Category[] =>
  cats.flatMap((c) => [c, ...flattenCategories(c.children ?? [])]);
