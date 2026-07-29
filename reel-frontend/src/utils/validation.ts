/** Tiny dependency-free form validation helpers. */

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Errors<T> = Partial<Record<keyof T, string>>;

export function isEmail(v: string): boolean {
  return EMAIL_RE.test(v.trim());
}

export function required(v: string | undefined | null): string | undefined {
  return v && v.trim().length ? undefined : 'This field is required.';
}

export function minLen(v: string, n: number, label = 'This'): string | undefined {
  return v.length >= n ? undefined : `${label} must be at least ${n} characters.`;
}

/** Backend Identity default expects length + upper + lower + digit. Mirror softly. */
export function validatePassword(v: string): string | undefined {
  if (!v) return 'Password is required.';
  if (v.length < 6) return 'Password must be at least 6 characters.';
  if (!/[a-z]/.test(v) || !/[A-Z]/.test(v) || !/\d/.test(v)) {
    return 'Use upper, lower case letters and a number.';
  }
  return undefined;
}

/** Returns the first error found, or undefined. */
export function firstError(errs: Record<string, string | undefined>): string | undefined {
  return Object.values(errs).find(Boolean);
}
