import { nanoid } from 'nanoid';
import { create } from 'zustand';

export type Notification = {
  id: string;
  type: 'info' | 'warning' | 'success' | 'error';
  title: string;
  message?: string;
  group?: string;
  action?: { text: string; onClick: () => void };
};

type NotificationsStore = {
  notifications: Notification[];
  addNotification: (notification: Omit<Notification, 'id'>) => void;
  dismissNotification: (id: string) => void;
};

export const useNotifications = create<NotificationsStore>((set) => ({
  notifications: [],
  addNotification: (notification) =>
    set((state) => ({
      notifications: [
        // The reason an equal message is replaced is because a page that asks the server again and again would fill the screen with copies.
        ...state.notifications.filter(
          (old) =>
            !(notification.group && old.group === notification.group) &&
            // The reason a success removes the errors is because the user tried again and it worked, so the old error is no longer true.
            !(notification.type === 'success' && old.type === 'error') &&
            (old.type !== notification.type ||
              old.title !== notification.title ||
              old.message !== notification.message),
        ),
        { id: nanoid(), ...notification },
      ],
    })),
  dismissNotification: (id) =>
    set((state) => ({
      notifications: state.notifications.filter(
        (notification) => notification.id !== id,
      ),
    })),
}));
