import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import { ProductReport } from '@/types/api';

export const PRODUCT_REPORT_REASONS = [
  { value: 'prohibited', label: 'Prohibited product' },
  { value: 'counterfeit', label: 'Fake or copied product' },
  { value: 'misleading', label: 'Wrong photo, price or description' },
  { value: 'offensive', label: 'Offensive content' },
  { value: 'other', label: 'Other' },
];
export const productReportReason = (reason: string) =>
  PRODUCT_REPORT_REASONS.find((r) => r.value === reason)?.label ?? reason;

type ProductReportPage = { items: ProductReport[]; has_more: boolean };

export const useProductReports = (resolved: boolean) =>
  useInfiniteQuery({
    queryKey: ['product-reports', resolved],
    queryFn: ({ pageParam }) =>
      apiGet<ProductReportPage>('/api/products/_reports', {
        resolved,
        before_id: pageParam || undefined,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.has_more ? last.items.at(-1)?.id : undefined,
    staleTime: 0,
  });

export const useReportProduct = () =>
  useMutation({
    mutationFn: ({
      productId,
      ...data
    }: {
      productId: number;
      reason: string;
      note: string;
    }) => apiPost(`/api/products/${productId}/reports`, data),
  });

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [['product-reports'], ['product'], ['products']].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
};

export const useResolveProductReport = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: number) => apiPut(`/api/products/_reports/${id}/resolve`),
    onSuccess: () => void refresh(),
  });
};

export const useRemoveProduct = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({
      productId,
      reason,
    }: {
      productId: number;
      reason: string;
    }) => apiPut(`/api/products/${productId}/removal`, { reason }),
    onSuccess: () => void refresh(),
  });
};

export const useRestoreProduct = () => {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (productId: number) =>
      apiDelete(`/api/products/${productId}/removal`),
    onSuccess: () => void refresh(),
  });
};
