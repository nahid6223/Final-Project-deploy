import axios, { AxiosError, type AxiosInstance } from 'axios';
import type { ApiError } from '@/types/api';
import { getToken } from './tokenStorage';
import { authActions } from '@/store/authStore';
import { toast } from '@/store/uiStore';

// Opt a request out of the global error UX (no toast, no 401 redirect). Used by
// silent background calls like periodic playback-position saves.
declare module 'axios' {
  export interface AxiosRequestConfig {
    silent?: boolean;
  }
}

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'https://localhost:7048/api';

export const api: AxiosInstance = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

/* --- Request: attach the Bearer token (separate from SignalR's ?access_token) --- */
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const AUTH_PATHS = ['/login', '/register', '/confirm-email', '/forgot-password', '/reset-password'];

function onAuthPage(): boolean {
  return AUTH_PATHS.some((p) => window.location.pathname.startsWith(p));
}

/** Pull the backend's uniform `{ status, message }` message out of an error. */
export function extractApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiError | string | undefined;
    if (typeof data === 'string') return { status: error.response?.status, message: data };
    return {
      status: error.response?.status,
      message: data?.message ?? error.message,
    };
  }
  return { message: error instanceof Error ? error.message : 'Unexpected error' };
}

/* --- Response: global 401 / 403 / network handling --- */
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    // Silent requests handle their own outcome — never toast or bounce them.
    if (error.config?.silent) return Promise.reject(error);

    const status = error.response?.status;
    // Auth endpoints (login, confirm, reset, …) own their own error UX — a 401
    // there means "bad credentials", not "session expired", so don't bounce/logout.
    const isAuthFlow = error.config?.url?.includes('/Auth/') ?? false;

    if (status === 401 && !isAuthFlow) {
      // token invalid/expired — clear session and bounce to login (once)
      authActions.logout();
      if (!onAuthPage()) {
        const from = encodeURIComponent(window.location.pathname + window.location.search);
        toast.error('Your session has expired. Please sign in again.');
        window.location.assign(`/login?from=${from}`);
      }
    } else if (status === 403) {
      // legitimately forbidden (e.g. non-admin hitting an admin write) — do NOT log out
      toast.error("You don't have permission to do that.");
    } else if (!error.response) {
      // no response at all — network / CORS / server down
      toast.error('Network error — is the API running at ' + baseURL + '?');
    } else if (status && status >= 500) {
      toast.error(extractApiError(error).message ?? 'Something went wrong on the server.');
    }

    return Promise.reject(error);
  },
);

export default api;
