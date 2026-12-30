import { Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

import {
  ReviewFilter,
  useMyReview,
  useReviewSummary,
  useReviews,
} from '../api/reviews';

import { ReviewForm } from './review-form';
import { ReviewItem } from './review-item';
import { ReviewSummary } from './review-summary';

const STARS = [5, 4, 3, 2, 1];

type FilterOption = { label: string; count: number; value: ReviewFilter };
type ProductReviewsProps = { productId: number; sellerId?: number };

export const ProductReviews = ({
  productId,
  sellerId,
}: ProductReviewsProps) => {
  const user = useUser().data;
  const [filter, setFilter] = useState<ReviewFilter>({});
  const isFiltered = !!filter.rating || !!filter.with_photos;
  const query = useReviews(productId, filter);
  const summary = useReviewSummary(productId).data;
  const isSeller = !!user && user.id === sellerId;
  const mine = useMyReview(productId, !!user && !isSeller).data;
  const own = mine?.review ?? undefined;
  // The reason a filtered list keeps the own review is because its number would otherwise not agree with the count on the button.
  const reviews = (
    query.data?.pages.flatMap((page) => page.items) ?? []
  ).filter((review) => isFiltered || review.id !== own?.id);
  // The reason the form stays open after a failed save is because the review can exist already while some of its photos were not sent.
  const [isSaving, setIsSaving] = useState(false);
  const location = useLocation();
  const section = useRef<HTMLElement>(null);

  // The reason the page scrolls here is because the reviews appear only after the product is loaded, too late for the browser to find the link target.
  useEffect(() => {
    if (location.hash === '#reviews') section.current?.scrollIntoView?.();
  }, [location.hash]);

  return (
    <section
      ref={section}
      id="reviews"
      className="mt-10 scroll-mt-32 space-y-4 sm:scroll-mt-20"
    >
      <h2 className="text-lg font-semibold">Reviews</h2>
      {!!summary?.review_count && <ReviewSummary summary={summary} />}

      {!user && (
        <p className="text-sm text-muted-foreground">
          <Link
            to={paths.auth.login.getHref(location.pathname)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-primary underline underline-offset-4 hover:no-underline"
          >
            Log in
          </Link>{' '}
          to write a review. Reviews require a completed purchase.
        </p>
      )}
      {mine &&
        (mine.can_review || isSaving ? (
          <ReviewForm
            productId={productId}
            review={own}
            onStart={() => setIsSaving(true)}
            onDone={() => setIsSaving(false)}
            onCancel={() => setIsSaving(false)}
          />
        ) : own ? (
          <ul aria-label="Your review">
            <ReviewItem review={own} isSeller={false} />
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            You can write a review after you receive this product and complete
            the order.
          </p>
        ))}

      {!!summary?.review_count && (
        <div
          role="group"
          aria-label="Filter reviews"
          className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap"
        >
          {[
            { label: 'All', count: summary.review_count, value: {} },
            ...STARS.map((rating) => ({
              label: `${rating} star${rating === 1 ? '' : 's'}`,
              count: summary.rating_counts[rating] ?? 0,
              value: { rating },
            })),
            {
              label: 'With photos',
              count: summary.photo_review_count,
              value: { with_photos: true as const },
            },
          ].map(({ label, count, value }: FilterOption) => {
            const isActive =
              filter.rating === value.rating &&
              filter.with_photos === value.with_photos;
            if (!count && !isActive) return null;
            return (
              <Button
                key={label}
                variant={isActive ? 'default' : 'outline'}
                aria-pressed={isActive}
                className="min-h-11 shrink-0"
                onClick={() => setFilter(value)}
              >
                {label} ({count})
              </Button>
            );
          })}
        </div>
      )}
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading reviews"
        errorMessage="Could not load reviews."
        skeletonClassName="h-20 w-full"
        skeletonCount={2}
      />
      {query.data && reviews.length === 0 && (isFiltered || !own) && (
        <EmptyState
          icon={Star}
          title={isFiltered ? 'No reviews match this filter' : 'No reviews yet'}
        />
      )}
      <ul className="space-y-3">
        {reviews.map((review) => (
          <ReviewItem key={review.id} review={review} isSeller={isSeller} />
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          variant="outline"
          isLoading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more reviews
        </Button>
      )}
    </section>
  );
};
