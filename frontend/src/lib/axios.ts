import axios, { AxiosError } from 'axios';

import { API_ENDPOINTS } from '@/config/endpoints';

import { useAuthStore } from '@/stores/auth.store';

import { requestSettled, requestStarted } from './serverWake';

import type { User } from '@/types/auth.types';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

export type ApiErrorResponse = {
  message: string | string[];
  error: string;
  statusCode: number;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

// Add access token to request headers
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  requestStarted();

  return config;
});

// Registered before the refresh handler, so it sees every response exactly
// once — including the 401s that handler retries.
api.interceptors.response.use(
  (response) => {
    requestSettled(true);
    return response;
  },
  (error: AxiosError) => {
    requestSettled(Boolean(error.response));
    return Promise.reject(error);
  },
);

// Handle 401 responses and refresh token logic
let isRefreshing = false;
let refreshWaitlist: Array<(token: string | null) => void> = [];

const notifyRefreshWaitlist = (token: string | null) => {
  refreshWaitlist.forEach((cb) => cb(token));
  refreshWaitlist = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const originalRequest = error?.config as
      | (typeof error.config & { _retry?: boolean })
      | undefined;

    const status = error?.response?.status;

    if (!originalRequest || status !== 401) {
      return Promise.reject(error);
    }

    if (originalRequest._retry) {
      useAuthStore.getState().logout();
      return Promise.reject(error);
    }

    // The refresh call itself failed. The caller below decides whether that
    // ends the session — it knows which session the refresh was for.
    if (originalRequest.url?.includes(API_ENDPOINTS.REFRESH_TOKEN)) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        refreshWaitlist.push((token) => {
          if (!token) {
            reject(error);
            return;
          }

          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers.Authorization = `Bearer ${token}`;
          resolve(api(originalRequest));
        });
      });
    }

    isRefreshing = true;

    // A refresh speaks only for the session it started from. The API may be
    // waking up (~25 s), and the user can sign in again meanwhile; a late
    // failure must not sign out that new session, and a late success must not
    // overwrite its token.
    const sessionToken = useAuthStore.getState().accessToken;
    const isSameSession = () =>
      useAuthStore.getState().accessToken === sessionToken;

    try {
      const refreshResponse = await api.post<{
        accessToken: string;
        user: User;
      }>(API_ENDPOINTS.REFRESH_TOKEN);

      const newAccessToken = refreshResponse.data?.accessToken;
      const refreshedUser = refreshResponse.data?.user;

      if (!newAccessToken) {
        throw new Error('Missing access token in refresh response');
      }

      if (isSameSession()) {
        useAuthStore.getState().setAccessToken(newAccessToken);
        if (refreshedUser) {
          useAuthStore.getState().setUser(refreshedUser);
        }
      }
      notifyRefreshWaitlist(newAccessToken);

      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      if (isSameSession()) {
        useAuthStore.getState().logout();
      }
      notifyRefreshWaitlist(null);
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  },
);

// Handle API errors globally
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof AxiosError && error.response?.data) {
    const data = error.response.data as ApiErrorResponse;

    if (Array.isArray(data.message)) {
      return data.message.join(', ');
    }

    if (typeof data.message === 'string') {
      return data.message;
    }
  }

  return 'Unexpected error occurred';
}

export default api;
