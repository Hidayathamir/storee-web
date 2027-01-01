import { configureAuth } from 'react-query-auth';
import { Navigate, useLocation } from 'react-router';
import { z } from 'zod';

import { QueryState } from '@/components/ui/query-state';
import { paths } from '@/config/paths';
import { ListResponse, User, UserLoginResponse } from '@/types/api';

import { apiGet, apiPost } from './api-client';
import { clearSession, hasSession, markSession } from './session';

const getUser = async (): Promise<User | null> => {
  // The reason guests skip _current is because a logged-out visit 401s on every public page; the persistent flag is enough to know there is no session to probe.
  if (!hasSession()) return null;
  // The reason this calls _current when a session flag exists is because the HttpOnly cookie is invisible to JavaScript, so the server session check is the only source of truth.
  try {
    const user = await apiGet<User>('/api/users/_current');
    markSession();
    return user;
  } catch (e) {
    // The reason only 401 clears the session flag is because a 500 or network error must not log the user out.
    if ((e as { status?: number }).status !== 401) throw e;
    clearSession();
    return null;
  }
};

const logout = async (): Promise<void> => {
  try {
    await apiPost('/api/users/_logout', {});
  } catch (e) {
    // The reason only 401 is ignored is because any other failure leaves the login cookie in the browser, and the next person could use it.
    if ((e as { status?: number }).status !== 401) throw e;
  }
  clearSession();
};

export const loginInputSchema = z.object({
  username: z.string().min(1, 'Required'),
  password: z.string().min(1, 'Required'),
});

export type LoginInput = z.infer<typeof loginInputSchema>;

export const loginWithUsernameAndPassword = (
  data: LoginInput,
): Promise<UserLoginResponse> => apiPost('/api/users/_login', data);

export const registerInputSchema = z.object({
  name: z.string().min(1, 'Required').max(100),
  username: z
    .string()
    .min(1, 'Required')
    .regex(
      /^[A-Za-z0-9._]{3,30}$/,
      'Use 3 to 30 letters, digits, dots or underscores. No spaces.',
    ),
  email: z.string().min(1, 'Required').email('Invalid email').max(255),
  password: z.string().min(12, 'At least 12 characters').max(100),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;

const registerWithEmailAndPassword = (data: RegisterInput): Promise<User> =>
  apiPost('/api/users', data);

const fetchCurrentUser = () => apiGet<User>('/api/users/_current');

const toUser = (login: UserLoginResponse): User => ({
  id: login.id,
  username: login.username,
  name: login.name,
  email: '',
  is_seller: login.is_seller ?? false,
  is_admin: login.is_admin ?? false,
  avatar_url: login.avatar_url,
  bio: '',
  email_verified_at: null,
  created_at: login.created_at,
  updated_at: login.updated_at,
});

export const USER_KEY = ['authenticated-user'];

const authConfig = {
  userKey: USER_KEY,
  userFn: getUser,
  loginFn: async (data: LoginInput) => {
    const response = await loginWithUsernameAndPassword(data);
    markSession();
    try {
      return await fetchCurrentUser();
    } catch {
      return toUser(response);
    }
  },
  registerFn: async (data: RegisterInput) => {
    await registerWithEmailAndPassword(data);
    const login = await loginWithUsernameAndPassword({
      username: data.username,
      password: data.password,
    });
    markSession();
    try {
      return await fetchCurrentUser();
    } catch {
      return toUser(login);
    }
  },
  logoutFn: logout,
};

export const { useUser, useLogin, useLogout, useRegister } =
  configureAuth(authConfig);

// The reason a user who is not loaded yet counts as logged in is because bad internet must not show "Log in" to a buyer who is logged in.
export const useLoggedIn = () => {
  const user = useUser();
  return !!user.data || (!user.isSuccess && hasSession());
};

export const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const user = useUser();
  const location = useLocation();

  if (user.isPending) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Loading…
      </p>
    );
  }

  if (user.isLoadingError) {
    return (
      <main className="p-4">
        <QueryState
          isLoading={false}
          isError
          onRetry={() => user.refetch()}
          loadingLabel="Loading"
          errorMessage="We cannot reach Storee."
        />
      </main>
    );
  }

  if (!user.data) {
    return (
      <Navigate
        to={paths.auth.login.getHref(location.pathname + location.search)}
        replace
      />
    );
  }

  return children;
};

export type { ListResponse };
