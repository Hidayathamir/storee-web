import Axios, { InternalAxiosRequestConfig } from 'axios';

import { useNotifications } from '@/components/ui/notifications';
import { env } from '@/config/env';
import { paths } from '@/config/paths';

import { clearToken, getToken } from './token';

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function authRequestInterceptor(config: InternalAxiosRequestConfig) {
  if (config.headers) {
    config.headers.Accept = 'application/json';
  }
  const token = getToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}

export const api = Axios.create({
  baseURL: env.API_URL,
});

api.interceptors.request.use(authRequestInterceptor);
api.interceptors.response.use(
  (response) => {
    // Backend envelope: { data, paging, error_message, error_detail }
    const body = response.data;
    if (body && typeof body === 'object' && 'data' in body) {
      return body.data;
    }
    return body;
  },
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;
    const message =
      data?.error_message || data?.message || error.message || 'Request failed';

    useNotifications.getState().addNotification({
      type: 'error',
      title: 'Error',
      message,
    });

    if (status === 401 && getToken()) {
      clearToken();
      const redirectTo = window.location.pathname;
      window.location.href = paths.auth.login.getHref(redirectTo);
    }

    return Promise.reject(new ApiError(message, status));
  },
);

/** Typed helpers: api-client unwraps the envelope, so these return `data`. */
export const apiGet = <T>(url: string, params?: Record<string, unknown>) =>
  api.get<unknown, T>(url, { params });

export const apiPost = <T>(url: string, body?: unknown) =>
  api.post<unknown, T>(url, body);

export const apiPut = <T>(url: string, body?: unknown) =>
  api.put<unknown, T>(url, body);

export const apiPatch = <T>(url: string, body?: unknown) =>
  api.patch<unknown, T>(url, body);

export const apiDelete = <T>(url: string) => api.delete<unknown, T>(url);
