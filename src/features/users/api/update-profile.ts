import {
  useMutation,
  useQueryClient,
  UseMutationOptions,
} from '@tanstack/react-query';

import { apiPatch, apiPost } from '@/lib/api-client';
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

export const uploadAvatar = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return apiPost<User>('/api/users/_current/avatar', form);
};

// The reason the avatar upload caches the returned user is because the profile header and avatar images read from the ['user'] query, so the new photo must appear without a reload.
export function useUploadAvatar({
  mutationConfig,
}: {
  mutationConfig?: Omit<UseMutationOptions<User, Error, File>, 'mutationFn'>;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (user) => {
      queryClient.setQueryData(['user'], user);
      queryClient.invalidateQueries({ queryKey: ['user'] });
    },
    ...mutationConfig,
  });
}

export const useResendVerification = () =>
  useMutation({
    mutationFn: (email: string) =>
      apiPost('/api/users/_resend_verification', { email }),
  });
