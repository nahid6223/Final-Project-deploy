import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError, AuthResponse } from '@/types/api';
import { getToken } from './tokenStorage';
import { authActions } from '@/store/authStore';
import { toast } from '@/store/uiStore';

// Opt a request out of the global error UX (no toast, no 401 redirect). Used by
// silent background calls like periodic playback-position saves.
// `_retry` marks a request we've already replayed once after a token refresh.
declare module 'axios' {
  export interface AxiosRequestConfig {
    silent?: boolean;
    _retry?: boolean;
  }
}

// Same-origin relative base: requests go to the Vite dev server (http://localhost:5173/api/*)
// which proxies them to the HTTPS backend (see vite.config.ts server.proxy). This keeps the
// refresh cookie first-party, and matches a same-origin reverse-proxy production deployment.
// (SignalR hubs still target the absolute backend origin via VITE_API_BASE_URL — they auth by
// access_token query param, not the cookie, so they intentionally stay cross-origin.)
const baseURL = '/api';

export const api: AxiosInstance = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  // Send the refresh cookie on requests. Same-origin now, so this is belt-and-braces, but it
  // also keeps cookies flowing if the base URL is ever pointed at an absolute origin again.
  withCredentials: true,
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

// Credential endpoints own their own 401 semantics ("bad credentials" / "session gone"),
// so they must NOT trigger a token refresh or a retry. Everything else under /Auth (e.g.
// change-password, deactivate) is a normal authorized call and may refresh on 401.
const CREDENTIAL_AUTH_PATHS = [
  '/Auth/login',
  '/Auth/register',
  '/Auth/confirm-email',
  '/Auth/forgot-password',
  '/Auth/reset-password',
  '/Auth/refresh',
  '/Auth/logout',
];

function isCredentialAuthCall(url?: string): boolean {
  return !!url && CREDENTIAL_AUTH_PATHS.some((p) => url.includes(p));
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

/* --------------------------- Refresh-token queue --------------------------- */
// Only ONE /Auth/refresh call is ever in flight. Concurrent requests that 401 while a
// refresh is running park in `pendingQueue` and are replayed (or rejected) once it settles.
let isRefreshing = false;
let pendingQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

function flushQueue(error: unknown, token: string | null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (token) resolve(token);
    else reject(error);
  });
  pendingQueue = [];
}

/** Perform the actual refresh + session update once, returning the new access token. */
async function performRefresh(): Promise<string> {
  // Bare instance call: goes through withCredentials (sends the cookie). Because the URL is
  // a credential path, a 401 here will NOT recurse back into this interceptor's refresh path.
  const { data } = await api.post<AuthResponse>('/Auth/refresh');
  authActions.setSession(data); // updates tokenStorage + auth store in one shot
  return data.accessToken;
}

function forceLogout(): void {
  authActions.logout();
  if (!onAuthPage()) {
    const from = encodeURIComponent(window.location.pathname + window.location.search);
    toast.error('Your session has expired. Please sign in again.');
    window.location.assign(`/login?from=${from}`);
  }
}

/* --- Response: refresh-on-401, then the usual 403 / network / 500 handling --- */
api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig | undefined;
    const status = error.response?.status;

    // Silent requests handle their own outcome — never toast, refresh, or bounce them.
    if (original?.silent) return Promise.reject(error);

    const isCredentialCall = isCredentialAuthCall(original?.url);

    /* ---- Access token expired: try to transparently refresh & replay once ---- */
    if (status === 401 && !isCredentialCall && original && !original._retry) {
      // A refresh is already running — queue this request and replay it afterwards.
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (token: string) => {
              original._retry = true;
              original.headers.Authorization = `Bearer ${token}`;
              resolve(api(original));
            },
            reject,
          });
        });
      }

      original._retry = true;
      isRefreshing = true;
      try {
        const newToken = await performRefresh();
        flushQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        flushQueue(refreshError, null);
        // Only a DEFINITIVE auth failure means the session is really gone: the /Auth/refresh
        // endpoint actually answered 401/403 (refresh token invalid / expired / reused). A
        // transient failure with NO response — the backend restarting in dev (VS rebuild),
        // a dropped connection, CORS/proxy hiccup — must NOT log the user out: the refresh
        // cookie is still valid, so a later request refreshes cleanly once the API is back.
        // Previously ANY refresh error forced logout, which silently signed users out whenever
        // the access token happened to expire during a brief backend outage.
        const refreshStatus = (refreshError as AxiosError)?.response?.status;
        if (refreshStatus === 401 || refreshStatus === 403) {
          forceLogout();
        } else if (!(refreshError as AxiosError)?.response) {
          // Transient/network failure — surface it like any other network error, keep the session.
          toast.error('Network error — is the API running and the Vite /api proxy reachable?');
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    /* ---- Everything else: the pre-existing global UX ---- */
    if (status === 401 && !isCredentialCall) {
      // Reached here only if a retry already failed — treat as session gone.
      forceLogout();
    } else if (status === 403) {
      // legitimately forbidden (e.g. non-admin hitting an admin write) — do NOT log out
      toast.error("You don't have permission to do that.");
    } else if (!error.response) {
      // no response at all — network / CORS / server down
      toast.error('Network error — is the API running and the Vite /api proxy reachable?');
    } else if (status && status >= 500) {
      toast.error(extractApiError(error).message ?? 'Something went wrong on the server.');
    }

    return Promise.reject(error);
  },
);

export default api;
