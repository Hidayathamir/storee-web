import { TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';

type QueryStateProps = {
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  loadingLabel: string;
  errorMessage?: string;
  skeletonClassName?: string;
  skeletonCount?: number;
};

// The reason loading and error share one component is because every list page needs the same three states: skeleton while pending, retry on error, content otherwise.
export const QueryState = ({
  isLoading,
  isError,
  onRetry,
  loadingLabel,
  errorMessage = 'Could not load this page. Please try again.',
  skeletonClassName = 'h-24 w-full',
  skeletonCount = 3,
}: QueryStateProps) => {
  if (isLoading) {
    return (
      <div role="status" aria-label={loadingLabel} className="space-y-3">
        {Array.from({ length: skeletonCount }).map((_, i) => (
          <Skeleton key={i} className={skeletonClassName} />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <EmptyState
        role="alert"
        tone="bad"
        icon={TriangleAlert}
        title={errorMessage}
      >
        {onRetry && (
          <Button type="button" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
      </EmptyState>
    );
  }
  return null;
};
