import { Star } from 'lucide-react';
import { useState } from 'react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import { useShopReviews } from '@/features/products/api/reviews';
import { ReviewItem } from '@/features/products/components/review-item';

const SellerReviewsRoute = () => {
  const [unanswered, setUnanswered] = useState(true);
  const query = useShopReviews(unanswered);
  const reviews = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <ContentLayout title="Seller reviews">
      <label className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={unanswered}
          onChange={(e) => setUnanswered(e.target.checked)}
          className="size-4"
        />
        Only without a reply
      </label>
      <QueryState
        isLoading={query.isLoading}
        isError={query.isError && !query.data}
        onRetry={() => query.refetch()}
        loadingLabel="Loading reviews"
        errorMessage="Could not load the reviews."
      />
      {query.data && reviews.length === 0 && (
        <EmptyState
          icon={Star}
          title={unanswered ? 'No reviews wait for a reply' : 'No reviews yet'}
          hint="Buyers can write a review after they receive an order."
        />
      )}
      <ul className="space-y-3">
        {reviews.map((review) => (
          <ReviewItem key={review.id} review={review} isSeller />
        ))}
      </ul>
      {query.hasNextPage && (
        <Button
          className="mt-4"
          variant="outline"
          isLoading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </ContentLayout>
  );
};

export default SellerReviewsRoute;
