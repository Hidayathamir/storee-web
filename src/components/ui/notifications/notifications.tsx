import { Notification } from './notification';
import { useNotifications } from './notifications-store';

export const Notifications = () => {
  const { notifications, dismissNotification } = useNotifications();

  return (
    <div
      aria-live="assertive"
      data-notifications
      className="pointer-events-none fixed inset-0 z-[70] flex flex-col items-end space-y-4 px-4 pb-6 pt-32 sm:px-6 sm:pt-20"
    >
      {notifications.map((notification) => (
        <Notification
          key={notification.id}
          notification={notification}
          onDismiss={dismissNotification}
        />
      ))}
    </div>
  );
};
