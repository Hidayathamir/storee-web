import { Bell } from 'lucide-react';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { QueryState } from '@/components/ui/query-state';
import {
  useMarkAllRead,
  useNotificationsList,
} from '@/features/notifications/api/notifications';
import { NotificationRow } from '@/features/notifications/components/notification-row';

const NotificationsRoute = () => {
  const listQuery = useNotificationsList();
  const markAll = useMarkAllRead();
  const items = listQuery.data?.items ?? [];
  const unread = listQuery.data?.unread_count ?? 0;

  return (
    <ContentLayout title="Notifications">
      <Head title="Notifications" />
      {items.length > 0 && (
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
      )}

      <QueryState
        isLoading={listQuery.isLoading}
        isError={listQuery.isLoadingError}
        onRetry={() => listQuery.refetch()}
        loadingLabel="Loading notifications"
        errorMessage="Could not load notifications."
        skeletonClassName="h-16 w-full"
      />
      {!listQuery.isLoading &&
        !listQuery.isLoadingError &&
        items.length === 0 && (
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            hint="News about your orders, chats and shops shows here."
          />
        )}

      <ul className="divide-y overflow-hidden rounded-lg border bg-card empty:hidden">
        {items.map((n) => (
          <li key={n.id}>
            <NotificationRow notification={n} />
          </li>
        ))}
      </ul>
    </ContentLayout>
  );
};

export default NotificationsRoute;
