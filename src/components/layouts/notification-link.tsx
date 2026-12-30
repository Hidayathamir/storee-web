import { Bell } from 'lucide-react';
import { Link } from 'react-router';

import { paths } from '@/config/paths';
import { useUnreadCount } from '@/features/notifications/api/notifications'; // eslint-disable-line import/no-restricted-paths
import { useLoggedIn } from '@/lib/auth';

export const NotificationLink = () => {
  const loggedIn = useLoggedIn();
  const count =
    useUnreadCount({ queryConfig: { enabled: loggedIn } }).data?.unread_count ??
    0;
  return (
    <Link
      to={paths.app.notifications.getHref()}
      aria-label={count > 0 ? `Notifications, ${count} new` : 'Notifications'}
      className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-md hover:bg-white/10"
    >
      <Bell className="size-6" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-background px-1 text-xs font-semibold text-primary"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
};
