import { Link } from 'react-router';

import { ContentLayout } from '@/components/layouts/content-layout';
import { Head } from '@/components/seo';
import { Button } from '@/components/ui/button';
import { paths } from '@/config/paths';
import {
  useMarkAllRead,
  useMarkRead,
  useNotificationsList,
} from '@/features/notifications/api/notifications';
import { cn } from '@/utils/cn';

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
        <p className="text-sm text-gray-600">{unread} unread</p>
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

      {listQuery.isLoading && <p className="text-sm">Loading notifications…</p>}
      {!listQuery.isLoading && items.length === 0 && (
        <div className="rounded border bg-white p-8 text-center">
          <p className="font-medium">No notifications</p>
        </div>
      )}

      <div className="space-y-2">
        {items.map((n) => (
          <div
            key={n.id}
            className={cn(
              'rounded border bg-white p-3 text-sm',
              !n.read_at && 'border-blue-300 bg-blue-50',
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{n.title}</p>
                <p className="text-gray-700">{n.message}</p>
                <p className="text-xs text-gray-400">
                  {new Date(n.created_at).toLocaleString()}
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
                  className="text-blue-600 hover:underline"
                >
                  View order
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
