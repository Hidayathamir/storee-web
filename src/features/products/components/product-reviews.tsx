import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router';

import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { useUser } from '@/lib/auth';

import { useReviewSummary, useReviews } from '../api/reviews';

import { ReviewForm } from './review-form';
import { ReviewItem } from './review-item';

type ProductReviewsProps = { productId: number; sellerId?: number };

export const ProductReviews = ({
  productId,
  sellerId,
}: ProductReviewsProps) => {
  const user = useUser().data;
  const query = useReviews(productId);
  const summary = useReviewSummary(productId).data;
  const reviews = query.data?.pages.flatMap((page) => page.items) ?? [];
  const isSeller = !!user && user.id === sellerId;
  const location = useLocation();
  const section = useRef<HTMLElement>(null);

  // The reason the page scrolls here is because the reviews appear only after the product is loaded, too late for the browser to find the link target.
  useEffect(() => {
    if (location.hash === '#reviews') section.current?.scrollIntoView?.();
  }, [location.hash]);

  return (
    <section ref={section} id="reviews" className="mt-10 space-y-4">
      <h2 className="text-lg font-semibold">Reviews</h2>
      {summary && (
        <p className="text-sm text-muted-foreground">
          Average rating: {summary.average_rating.toFixed(1)} ·{' '}
          {summary.review_count} review(s)
        </p>
      )}

      {!user && (
        <p className="text-sm text-muted-foreground">
          <Link
            to={paths.auth.login.getHref(location.pathname)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center text-primary hover:underline"
          >
            Log in
          </Link>{' '}
          to write a review. Reviews require a completed purchase.
        </p>
      )}
      {user &&
        !isSeller &&
        query.data &&
        !reviews.some((review) => review.user_id === user.id) && (
          <ReviewForm productId={productId} />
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
      {query.data && reviews.length === 0 && (
        <p className="text-sm text-muted-foreground">No reviews yet.</p>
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
