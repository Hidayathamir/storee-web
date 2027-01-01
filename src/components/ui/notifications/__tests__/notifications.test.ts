import { renderHook, act } from '@testing-library/react';

import { useKeyboardHeight } from '@/hooks/use-keyboard-height';

import { useNotifications, Notification } from '../notifications-store';

test('should add and remove notifications', () => {
  const { result } = renderHook(() => useNotifications());

  expect(result.current.notifications.length).toBe(0);

  const notification: Notification = {
    id: '123',
    title: 'Hello World',
    type: 'info',
    message: 'This is a notification',
  };

  act(() => {
    result.current.addNotification(notification);
  });

  expect(result.current.notifications).toContainEqual(notification);

  act(() => {
    result.current.dismissNotification(notification.id);
  });

  expect(result.current.notifications).not.toContainEqual(notification);
});

test('a success removes the old errors, and keeps the rest', () => {
  useNotifications.setState({ notifications: [] });
  const { addNotification } = useNotifications.getState();
  addNotification({ type: 'error', title: 'That did not work' });
  addNotification({ type: 'error', title: 'Wait', group: 'wait' });
  addNotification({ type: 'warning', title: 'No internet' });
  addNotification({ type: 'success', title: 'Saved' });
  const titles = () =>
    useNotifications.getState().notifications.map((n) => n.title);
  expect(titles()).toEqual(['No internet', 'Saved']);
  addNotification({ type: 'error', title: 'That did not work' });
  expect(titles()).toEqual(['No internet', 'Saved', 'That did not work']);
});

test('a message moves above the keyboard of a phone, but not when the page is zoomed', () => {
  const view = Object.assign(new EventTarget(), {
    height: window.innerHeight,
    offsetTop: 0,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', view);
  const { result, unmount } = renderHook(() => useKeyboardHeight());
  const change = (values: Partial<typeof view>) =>
    act(() => {
      Object.assign(view, values);
      view.dispatchEvent(new Event('resize'));
    });
  expect(result.current).toBe(0);
  change({ height: window.innerHeight - 300 });
  expect(result.current).toBe(300);
  change({ scale: 2 });
  expect(result.current).toBe(0);
  unmount();
  vi.unstubAllGlobals();
});
