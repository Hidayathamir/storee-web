import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

import { Notification } from './notification';
import { useNotifications } from './notifications-store';

export const Notifications = () => {
  const { notifications, dismissNotification } = useNotifications();
  const keyboardHeight = useKeyboardHeight();

  // The reason a phone shows messages at the bottom is because the top of a page says what the buyer looks at. An open dialog has its buttons at the bottom, so there they go to the top.
  return (
    <div
      aria-live="assertive"
      data-notifications
      style={{ bottom: keyboardHeight }}
      className="pointer-events-none fixed inset-0 z-[70] flex flex-col items-end justify-end space-y-2 px-4 pb-24 pt-20 sm:justify-start sm:space-y-4 sm:px-6 sm:pb-6 [[data-scroll-locked]_&]:justify-start"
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
