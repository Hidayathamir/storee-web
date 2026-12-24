import { configureAuth } from 'react-query-auth';
import { Navigate, useLocation } from 'react-router';
import { z } from 'zod';

import { paths } from '@/config/paths';
import { ListResponse, User, UserLoginResponse } from '@/types/api';

import { apiGet, apiPost } from './api-client';
import { clearToken, getToken, setToken } from './token';

const getUser = async (): Promise<User | null> => {
  if (!getToken()) {
    return null;
  }
  try {
    return await apiGet<User>('/api/users/_current');
  } catch {
    clearToken();
    return null;
  }
};

const logout = async (): Promise<void> => {
  clearToken();
};

export const loginInputSchema = z.object({
  username: z.string().min(1, 'Required'),
  password: z.string().min(1, 'Required'),
});

export type LoginInput = z.infer<typeof loginInputSchema>;

const loginWithUsernameAndPassword = (
  data: LoginInput,
): Promise<UserLoginResponse> => apiPost('/api/users/_login', data);

export const registerInputSchema = z.object({
  name: z.string().min(1, 'Required').max(100),
  username: z.string().min(1, 'Required').max(100),
  email: z.string().min(1, 'Required').email('Invalid email').max(255),
  password: z.string().min(12, 'At least 12 characters').max(100),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

const registerWithEmailAndPassword = (data: RegisterInput): Promise<User> =>
  apiPost('/api/users', data);

const toUser = (login: UserLoginResponse): User => ({
  id: login.id,
  username: login.username,
  name: login.name,
  email: '',
  avatar_url: login.avatar_url,
  bio: '',
  email_verified_at: null,
  created_at: login.created_at,
  updated_at: login.updated_at,
});

const authConfig = {
  userFn: getUser,
  loginFn: async (data: LoginInput) => {
    const response = await loginWithUsernameAndPassword(data);
    setToken(response.token);
    return toUser(response);
  },
  registerFn: async (data: RegisterInput) => {
    await registerWithEmailAndPassword(data);
    const login = await loginWithUsernameAndPassword({
      username: data.username,
      password: data.password,
    });
    setToken(login.token);
    return toUser(login);
  },
  logoutFn: logout,
};

export const { useUser, useLogin, useLogout, useRegister, AuthLoader } =
  configureAuth(authConfig);

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const user = useUser();
  const location = useLocation();

  if (!user.data) {
    return (
      <Navigate to={paths.auth.login.getHref(location.pathname)} replace />
    );
  }

  return children;
};

export type { ListResponse };
