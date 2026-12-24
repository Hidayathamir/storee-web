import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import { ListResponse, ProductReview, ProductReviewSummary } from '@/types/api';

export const getReviewSummary = (productId: number | string) =>
  apiGet<ProductReviewSummary>(`/api/products/${productId}/reviews/summary`);

export function useReviewSummary({
  productId,
  queryConfig,
}: {
  productId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<ProductReviewSummary>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['review-summary', productId],
    queryFn: () => getReviewSummary(productId),
    enabled: !!productId,
    ...queryConfig,
  });
}

export const getReviews = (
  productId: number | string,
  params: { cursor?: string; limit?: number } = {},
): Promise<ListResponse<ProductReview>> =>
  apiGet(`/api/products/${productId}/reviews`, params);

export function useReviews({
  productId,
  queryConfig,
}: {
  productId: number | string;
  queryConfig?: Omit<
    UseQueryOptions<ListResponse<ProductReview>>,
    'queryKey' | 'queryFn'
  >;
}) {
  return useQuery({
    queryKey: ['reviews', productId],
    queryFn: () => getReviews(productId, { limit: 20 }),
    enabled: !!productId,
    ...queryConfig,
  });
}

type CreateReviewInput = {
  productId: number;
  rating: number;
  review_text?: string;
};
export const createReview = ({ productId, ...body }: CreateReviewInput) =>
  apiPost<ProductReview>(`/api/products/${productId}/reviews`, body);
export function useCreateReview({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<ProductReview, Error, CreateReviewInput>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createReview,
    ...mutationConfig,
    onSuccess: (data, vars, ctx, mutation) => {
      queryClient.invalidateQueries({ queryKey: ['reviews', vars.productId] });
      queryClient.invalidateQueries({
        queryKey: ['review-summary', vars.productId],
      });
      queryClient.invalidateQueries({ queryKey: ['product', vars.productId] });
      mutationConfig?.onSuccess?.(data, vars, ctx, mutation);
    },
  });
}

type UpdateReviewInput = {
  productId: number;
  reviewId: number;
  rating: number;
  review_text?: string;
};
export const updateReview = ({
  productId,
  reviewId,
  ...body
}: UpdateReviewInput) =>
  apiPut<ProductReview>(`/api/products/${productId}/reviews/${reviewId}`, body);
export function useUpdateReview({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<ProductReview, Error, UpdateReviewInput>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateReview,
    ...mutationConfig,
    onSuccess: (data, vars, ctx, mutation) => {
      queryClient.invalidateQueries({ queryKey: ['reviews', vars.productId] });
      queryClient.invalidateQueries({
        queryKey: ['review-summary', vars.productId],
      });
      queryClient.invalidateQueries({ queryKey: ['product', vars.productId] });
      mutationConfig?.onSuccess?.(data, vars, ctx, mutation);
    },
  });
}

type DeleteReviewInput = { productId: number; reviewId: number };
export const deleteReview = ({ productId, reviewId }: DeleteReviewInput) =>
  apiDelete<unknown>(`/api/products/${productId}/reviews/${reviewId}`);
export function useDeleteReview({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<unknown, Error, DeleteReviewInput>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteReview,
    ...mutationConfig,
    onSuccess: (data, vars, ctx, mutation) => {
      queryClient.invalidateQueries({ queryKey: ['reviews', vars.productId] });
      queryClient.invalidateQueries({
        queryKey: ['review-summary', vars.productId],
      });
      queryClient.invalidateQueries({ queryKey: ['product', vars.productId] });
      mutationConfig?.onSuccess?.(data, vars, ctx, mutation);
    },
  });
}
