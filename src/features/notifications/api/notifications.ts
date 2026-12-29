import {
  useMutation,
  useQuery,
  useQueryClient,
  UseMutationOptions,
  UseQueryOptions,
} from '@tanstack/react-query';

import { apiGet, apiPut } from '@/lib/api-client';
import { every } from '@/lib/live-signal';
import { ListNotificationsResponse, Notification } from '@/types/api';

export const getNotifications = (
  params: { cursor?: string; limit?: number } = {},
) => apiGet<ListNotificationsResponse>('/api/notifications', params);
export function useNotificationsList({
  queryConfig,
}: {
  queryConfig?: Omit<
    UseQueryOptions<ListNotificationsResponse>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['notifications'],
    refetchInterval: every(30_000),
    queryFn: () => getNotifications({ limit: 50 }),
    ...queryConfig,
  });
}

export const getUnreadCount = () =>
  apiGet<{ unread_count: number }>('/api/notifications/unread-count');
export function useUnreadCount({
  queryConfig,
}: {
  queryConfig?: Omit<
    UseQueryOptions<{ unread_count: number }>,
    'queryKey' | 'queryFn'
  >;
} = {}) {
  return useQuery({
    queryKey: ['notifications-unread'],
    refetchInterval: every(30_000),
    queryFn: getUnreadCount,
    ...queryConfig,
  });
}

export const markRead = (id: number) =>
  apiPut<Notification>(`/api/notifications/${id}/read`, {});
export function useMarkRead({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<Notification, Error, number>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
    ...mutationConfig,
  });
}

export const markAllRead = () =>
  apiPut<unknown>('/api/notifications/read-all', {});
export function useMarkAllRead({
  mutationConfig,
}: {
  mutationConfig?: Omit<UseMutationOptions<unknown, Error, void>, 'mutationFn'>;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-unread'] });
    },
    ...mutationConfig,
  });
}
