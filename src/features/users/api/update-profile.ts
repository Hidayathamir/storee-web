import {
  useMutation,
  useQueryClient,
  UseMutationOptions,
} from '@tanstack/react-query';

import { apiPatch, apiPost } from '@/lib/api-client';
import { loginWithUsernameAndPassword, USER_KEY } from '@/lib/auth';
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
      queryClient.setQueryData(USER_KEY, user);
    },
    ...mutationConfig,
  });
}

// The reason this logs in again is because a new password ends every login, also the one of this page.
export const useChangePassword = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      user,
      ...passwords
    }: {
      user: User;
      current_password: string;
      password: string;
    }) => {
      await updateProfile({ name: user.name, bio: user.bio, ...passwords });
      await loginWithUsernameAndPassword({
        username: user.username,
        password: passwords.password,
      });
    },
    // The reason the user loads again is because the new login can fail after the old one ended, and then the login page must open.
    onError: () => queryClient.invalidateQueries({ queryKey: USER_KEY }),
  });
};

export const uploadAvatar = (file: File) => {
  const form = new FormData();
  form.append('file', file);
  return apiPost<User>('/api/users/_current/avatar', form);
};

// The reason the avatar upload caches the returned user is because the profile header and avatar images read from this query, so the new photo must appear without a reload.
export function useUploadAvatar({
  mutationConfig,
}: {
  mutationConfig?: Omit<UseMutationOptions<User, Error, File>, 'mutationFn'>;
} = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadAvatar,
    onSuccess: (user) => {
      queryClient.setQueryData(USER_KEY, user);
    },
    ...mutationConfig,
  });
}

export const useResendVerification = () =>
  useMutation({
    mutationFn: (email: string) =>
      apiPost('/api/users/_resend_verification', { email }),
  });
