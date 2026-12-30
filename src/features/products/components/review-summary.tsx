import { Star } from 'lucide-react';

import { ProductReviewSummary } from '@/types/api';
import { cn } from '@/utils/cn';
import { plural } from '@/utils/plural';

const STARS = [5, 4, 3, 2, 1];

export const RatingStars = ({ rating }: { rating: number }) => (
  <span aria-hidden="true" className="flex">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={cn(
          'size-5',
          star <= Math.round(rating)
            ? 'fill-amber-400 text-amber-400'
            : 'fill-muted text-muted-foreground/40',
        )}
      />
    ))}
  </span>
);

export const ReviewSummary = ({
  summary,
}: {
  summary: ProductReviewSummary;
}) => (
  <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:gap-8 sm:p-6">
    <div className="flex items-center gap-4 sm:flex-col sm:gap-1">
      <p className="font-display text-4xl font-bold">
        {summary.average_rating.toFixed(1)}
        <span className="text-base font-normal text-muted-foreground">
          {' '}
          / 5
        </span>
      </p>
      <div>
        <RatingStars rating={summary.average_rating} />
        <p className="mt-1 text-sm text-muted-foreground sm:text-center">
          {plural(summary.review_count, 'review')}
        </p>
      </div>
    </div>
    <ul aria-label="Reviews per rating" className="flex-1 space-y-1 text-sm">
      {STARS.map((star) => {
        const count = summary.rating_counts[star] ?? 0;
        return (
          <li key={star} className="flex items-center gap-2">
            <span className="flex w-8 items-center gap-1">
              {star}
              <Star
                className="size-3.5 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
            </span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-amber-400"
                style={{ width: `${(count / summary.review_count) * 100}%` }}
              />
            </span>
            <span className="w-8 text-right text-muted-foreground">
              {count}
            </span>
          </li>
        );
      })}
    </ul>
  </div>
);
