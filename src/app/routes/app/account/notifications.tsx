import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import {
  useMarkAllRead,
  useMarkRead,
  useNotificationsList,
} from '@/features/notifications/api/notifications';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/format';

const NotificationsRoute = () => {
  const listQuery = useNotificationsList();
  const markRead = useMarkRead();
  const markAll = useMarkAllRead();
  const items = listQuery.data?.items ?? [];
  const unread = listQuery.data?.unread_count ?? 0;

  return (
    <ContentLayout title="Notifications">
      <Head title="Notifications" />
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{unread} unread</p>
        <Button
          size="sm"
          variant="outline"
          isLoading={markAll.isPending}
          onClick={() => markAll.mutate()}
          disabled={unread === 0}
        >
          Mark all read
        </Button>
      </div>

      <QueryState
        isLoading={listQuery.isLoading}
        isError={listQuery.isError}
        onRetry={() => listQuery.refetch()}
        loadingLabel="Loading notifications"
        errorMessage="Could not load notifications."
        skeletonClassName="h-16 w-full"
      />
      {!listQuery.isLoading && !listQuery.isError && items.length === 0 && (
        <div className="rounded border bg-card p-8 text-center">
          <p className="font-medium">No notifications</p>
        </div>
      )}

      <div className="space-y-2">
        {items.map((n) => (
          <div
            key={n.id}
            className={cn(
              'rounded border bg-card p-3 text-sm',
              !n.read_at && 'border-primary bg-accent',
            )}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-medium">{n.title}</p>
                <p className="text-foreground">{n.message}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(n.created_at)}
                </p>
              </div>
              {!n.read_at && (
                <Button
                  size="sm"
                  variant="outline"
                  isLoading={markRead.isPending}
                  onClick={() => markRead.mutate(n.id)}
                >
                  Mark read
                </Button>
              )}
              {!!n.order_id && (
                <Link
                  to={paths.app.order.getHref(n.order_id)}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                >
                  View order
                </Link>
              )}
              {!!n.product_id && (
                <Link
                  to={`${paths.product.getHref(n.product_id)}${n.type === 'review_replied' ? '#reviews' : ''}`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-md border bg-card px-3 text-sm font-medium hover:bg-accent"
                >
                  {n.type === 'review_replied' ? 'View reply' : 'View product'}
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    </ContentLayout>
  );
};

export default NotificationsRoute;
