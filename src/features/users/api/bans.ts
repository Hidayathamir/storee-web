import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';

import { apiDelete, apiGet, apiPut } from '@/lib/api-client';
import { BannedUserPage } from '@/types/api';

export const getBannedUsers = (beforeId: number) =>
  apiGet<BannedUserPage>('/api/users/_banned', {
    before_id: beforeId || undefined,
  });
export function useBannedUsers() {
  return useInfiniteQuery({
    queryKey: ['banned-users'],
    queryFn: ({ pageParam }) => getBannedUsers(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.has_more ? last.items.at(-1)?.id : undefined,
    staleTime: 0,
  });
}

export const banUser = ({
  userId,
  reason,
}: {
  userId: number;
  reason: string;
}) => apiPut<boolean>(`/api/users/${userId}/ban`, { reason });
export const unbanUser = (userId: number) =>
  apiDelete<boolean>(`/api/users/${userId}/ban`);

// The reason almost every query is loaded again is because a ban changes products, search, reports and orders at the same time.
const useRefresh = () => {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: ({ queryKey }) => queryKey[0] !== 'authenticated-user',
    });
};
export function useBanUser() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: banUser, onSuccess: () => void refresh() });
}
export function useUnbanUser() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: unbanUser,
    onSuccess: () => void refresh(),
  });
}
