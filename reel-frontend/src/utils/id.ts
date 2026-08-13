/**
 * A short, unique-enough client-side id for ephemeral things (toast ids, React keys, etc.).
 *
 * Deliberately does NOT call `crypto.randomUUID()` unconditionally: that API only exists in a
 * "secure context" (HTTPS or localhost). Served over plain HTTP in production, `crypto.randomUUID`
 * is `undefined`, so calling it throws a TypeError — which silently aborted the rest of whatever
 * function triggered a toast (cache updates, modal close, etc.). This helper prefers the native
 * UUID when available and falls back to a timestamp + random suffix everywhere else.
 *
 * The fallback contains only `[0-9a-z-]`, so it is always a valid React key / DOM id.
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}
