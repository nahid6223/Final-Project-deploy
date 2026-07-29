/**
 * Single source of truth for the JWT (localStorage + in-memory mirror).
 * Dependency-free so both the Axios layer and the auth store can use it without
 * import cycles. No refresh-token endpoint exists on the backend, so the raw
 * access token is persisted to survive reloads (see architecture notes).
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
