import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { api, apiDelete, apiGet, apiPost, apiPut } from '@/lib/api-client';
import {
  ListResponse,
  MyReview,
  ProductReview,
  ProductReviewSummary,
} from '@/types/api';

export const MAX_REVIEW_PHOTOS = 5;

const reviewPath = (productId: number, reviewId: number) =>
  `/api/products/${productId}/reviews/${reviewId}`;

export const getReviewSummary = (productId: number) =>
  apiGet<ProductReviewSummary>(`/api/products/${productId}/reviews/summary`);
export function useReviewSummary(productId: number) {
  return useQuery({
    queryKey: ['review-summary', productId],
    queryFn: () => getReviewSummary(productId),
  });
}

type ReviewPage = ListResponse<ProductReview>;
const nextCursor = (last: ReviewPage) =>
  last.has_more ? last.next_cursor : undefined;

export type ReviewFilter = { rating?: number; with_photos?: true };

export const getReviews = (
  productId: number,
  filter: ReviewFilter,
  cursor: string,
) =>
  apiGet<ReviewPage>(`/api/products/${productId}/reviews`, {
    ...filter,
    cursor: cursor || undefined,
  });
export function useReviews(productId: number, filter: ReviewFilter) {
  return useInfiniteQuery({
    queryKey: ['reviews', productId, 'list', filter],
    queryFn: ({ pageParam }) => getReviews(productId, filter, pageParam),
    initialPageParam: '',
    getNextPageParam: nextCursor,
  });
}

export const getShopReviews = (unanswered: boolean, cursor: string) =>
  apiGet<ReviewPage>('/api/products/_reviews', {
    unanswered: unanswered || undefined,
    cursor: cursor || undefined,
  });
export function useShopReviews(unanswered: boolean) {
  return useInfiniteQuery({
    queryKey: ['reviews', 'my-shop', unanswered],
    queryFn: ({ pageParam }) => getShopReviews(unanswered, pageParam),
    initialPageParam: '',
    getNextPageParam: nextCursor,
    staleTime: 0,
  });
}

export const getMyReview = (productId: number) =>
  apiGet<MyReview>(`/api/products/${productId}/reviews/_mine`);
export function useMyReview(productId: number, enabled: boolean) {
  return useQuery({
    queryKey: ['reviews', productId, 'mine'],
    queryFn: () => getMyReview(productId),
    enabled,
    staleTime: 0,
  });
}

export type NewPhoto = { id: string; blob: Blob; url: string };
export type SaveReviewInput = {
  productId: number;
  reviewId?: number;
  rating: number;
  review_text: string;
  removedPhotoIds: number[];
  newPhotos: NewPhoto[];
  onSaved: (reviewId: number) => void;
  onPhotoRemoved: (photoId: number) => void;
  onPhotoSent: (photo: NewPhoto) => void;
};
// The reason each step is reported is because a later step can fail, and then the next try must do only the steps that are left.
export const saveReview = async (input: SaveReviewInput) => {
  const { productId, reviewId, rating, review_text } = input;
  const body = { rating, review_text };
  const { id } = reviewId
    ? await apiPut<ProductReview>(reviewPath(productId, reviewId), body)
    : await apiPost<ProductReview>(`/api/products/${productId}/reviews`, body);
  input.onSaved(id);
  const photos = `${reviewPath(productId, id)}/photos`;
  for (const photoId of input.removedPhotoIds) {
    await apiDelete<ProductReview>(`${photos}/${photoId}`);
    input.onPhotoRemoved(photoId);
  }
  for (const photo of input.newPhotos) {
    const form = new FormData();
    form.append('file', photo.blob, 'photo.jpg');
    await api.post<unknown, ProductReview>(photos, form, { timeout: 60_000 });
    input.onPhotoSent(photo);
  }
};

const useRefresh = () => {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['reviews', 'review-summary', 'product', 'shop'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
};

export function useSaveReview() {
  // The reason the lists are loaded again also after an error is because the review can be saved while one of its photos failed.
  return useMutation({ mutationFn: saveReview, onSettled: useRefresh() });
}

type ReviewRef = { productId: number; reviewId: number };
export const deleteReview = ({ productId, reviewId }: ReviewRef) =>
  apiDelete<unknown>(reviewPath(productId, reviewId));
export function useDeleteReview() {
  return useMutation({ mutationFn: deleteReview, onSuccess: useRefresh() });
}

export const replyToReview = ({
  productId,
  reviewId,
  text,
}: ReviewRef & { text: string }) =>
  apiPut<ProductReview>(`${reviewPath(productId, reviewId)}/reply`, { text });
export function useReplyToReview() {
  return useMutation({ mutationFn: replyToReview, onSuccess: useRefresh() });
}
