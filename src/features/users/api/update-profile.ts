import {
  useMutation,
  useQueryClient,
  UseMutationOptions,
} from '@tanstack/react-query';

import { apiPatch } from '@/lib/api-client';
import { UpdateUserRequest, User } from '@/types/api';

export const updateProfile = (body: UpdateUserRequest) =>
  apiPatch<User>('/api/users/_current', body);
export function useUpdateProfile({
  mutationConfig,
}: {
  mutationConfig?: Omit<
    UseMutationOptions<User, Error, UpdateUserRequest>,
    'mutationFn'
  >;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (user) => {
      queryClient.setQueryData(['user'], user);
      queryClient.invalidateQueries({ queryKey: ['user'] });
    },
    ...mutationConfig,
  });
}
