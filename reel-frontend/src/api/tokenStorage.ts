/**
 * Single source of truth for the access token (localStorage + in-memory mirror).
 * Dependency-free so both the Axios layer and the auth store can use it without
 * import cycles. The access token is short-lived (15 min); a longer-lived refresh
 * token lives in an HttpOnly cookie (not readable here) and is exchanged for a new
 * access token via POST /Auth/refresh (see the axios response interceptor).
 */
const KEY = 'reel.token';

let memoryToken: string | null = null;

export function getToken(): string | null {
  if (memoryToken !== null) return memoryToken;
  try {
    memoryToken = localStorage.getItem(KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

export function setToken(token: string): void {
  memoryToken = token;
  try {
    localStorage.setItem(KEY, token);
  } catch {
    /* storage disabled — in-memory mirror still works for the session */
  }
}

export function clearToken(): void {
  memoryToken = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}
