import { Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { Form, Textarea } from '@/components/ui/form';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

import {
  useCreateReview,
  useDeleteReview,
  useReviewSummary,
  useReviews,
  useUpdateReview,
} from '../api/reviews';

const reviewSchema = z.object({
  rating: z.coerce.number().min(1).max(5),
  review_text: z.string().max(2000).optional(),
});

export const ProductReviews = ({ productId }: { productId: number }) => {
  const user = useUser();
  const currentUserId = user.data?.id;
  const reviewsQuery = useReviews({ productId });
  const summaryQuery = useReviewSummary({ productId });
  const createReview = useCreateReview();
  const updateReview = useUpdateReview();
  const deleteReview = useDeleteReview();
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);

  return (
    <section className="mt-10 space-y-4">
      <h2 className="text-lg font-semibold">Reviews</h2>
      {summaryQuery.data && (
        <p className="text-sm text-muted-foreground">
          Average rating: {(summaryQuery.data.average_rating ?? 0).toFixed(1)} ·{' '}
          {summaryQuery.data.review_count ?? 0} review(s)
        </p>
      )}

      {user.data ? (
        <Form
          schema={reviewSchema}
          onSubmit={(values) =>
            createReview.mutate({
              productId,
              rating: values.rating,
              review_text: values.review_text,
            })
          }
        >
          {({ register, formState }) => (
            <>
              <div>
                <p className="text-sm font-medium" id="rating-label">
                  Your rating
                </p>
                <input type="hidden" {...register('rating')} value={rating} />
                <div
                  role="group"
                  aria-labelledby="rating-label"
                  className="mt-1 flex gap-1"
                  onMouseLeave={() => setHoverRating(0)}
                >
                  {([1, 2, 3, 4, 5] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={rating === value}
                      aria-label={`${value} star${value === 1 ? '' : 's'}`}
                      className="flex size-11 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setRating(value)}
                      onMouseEnter={() => setHoverRating(value)}
                      onFocus={() => setHoverRating(value)}
                    >
                      <Star
                        aria-hidden="true"
                        className={
                          (hoverRating || rating) >= value
                            ? 'size-6 fill-amber-400 text-amber-400'
                            : 'size-6 text-muted-foreground'
                        }
                      />
                    </button>
                  ))}
                </div>
                <p
                  className="mt-1 text-sm text-muted-foreground"
                  aria-live="polite"
                >
                  {rating ? `${rating} of 5 stars` : 'Select a rating'}
                </p>
                {formState.errors['rating'] && (
                  <p className="mt-1 text-sm font-medium text-destructive">
                    {formState.errors['rating']?.message as string}
                  </p>
                )}
              </div>
              <Textarea
                label="Review (optional)"
                registration={register('review_text')}
                error={formState.errors['review_text']}
              />
              <Button
                type="submit"
                isLoading={createReview.isPending}
                size="sm"
              >
                Add review
              </Button>
            </>
          )}
        </Form>
      ) : (
        <p className="text-sm text-muted-foreground">
          <Link
            to={paths.auth.login.getHref()}
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-primary hover:underline"
          >
            Log in
          </Link>{' '}
          to write a review. Reviews require a completed purchase.
        </p>
      )}

      <QueryState
        isLoading={reviewsQuery.isLoading}
        isError={reviewsQuery.isError}
        onRetry={() => reviewsQuery.refetch()}
        loadingLabel="Loading reviews"
        errorMessage="Could not load reviews."
        skeletonClassName="h-20 w-full"
        skeletonCount={2}
      />
      {reviewsQuery.data?.items?.length === 0 && (
        <p className="text-sm text-muted-foreground">No reviews yet.</p>
      )}

      <ul className="space-y-3">
        {reviewsQuery.data?.items?.map((r) => (
          <li key={r.id} className="rounded border bg-card p-3">
            <p className="flex items-center gap-1 text-sm font-medium">
              <Star
                className="size-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {r.rating}/5
            </p>
            {r.review_text && (
              <p className="text-sm text-foreground">{r.review_text}</p>
            )}
            <p className="text-xs text-muted-foreground">
              {new Date(r.created_at).toLocaleDateString()}
            </p>
            {currentUserId === r.user_id && (
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={updateReview.isPending}
                  onClick={() =>
                    updateReview.mutate({
                      productId,
                      reviewId: r.id,
                      rating: r.rating,
                      review_text: r.review_text,
                    })
                  }
                >
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="destructive"
                  isLoading={deleteReview.isPending}
                  onClick={() =>
                    deleteReview.mutate({ productId, reviewId: r.id })
                  }
                >
                  Delete
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};
