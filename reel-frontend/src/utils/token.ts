/**
 * JWT decoding for the REEL backend.
 *
 * The backend builds tokens with full .NET `ClaimTypes` URIs (verified against
 * the running API), not short JWT names — so userId/name/email live under the
 * xmlsoap 2005/05 namespace and role under the microsoft 2008/06 namespace.
 * We read the long URIs first and fall back to short names for robustness.
 */
import type { AppRole } from '@/types/enums';

const CLAIM = {
  nameId: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier',
  name: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name',
  email: 'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress',
  role: 'http://schemas.microsoft.com/ws/2008/06/identity/claims/role',
} as const;

export interface JwtClaims {
  userId: string | null;
  username: string | null;
  email: string | null;
  roles: AppRole[];
  exp: number | null; // seconds since epoch
}

function base64UrlDecode(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
  const withPad = padded + '='.repeat((4 - (padded.length % 4)) % 4);
  const binary = atob(withPad);
  // handle UTF-8 payloads
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function decodeJwt(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    return JSON.parse(base64UrlDecode(parts[1])) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function pick(payload: Record<string, unknown>, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = payload[k];
    if (typeof v === 'string' && v.length) return v;
  }
  return null;
}

export function getClaims(token: string): JwtClaims | null {
  const payload = decodeJwt(token);
  if (!payload) return null;

  const rawRole = payload[CLAIM.role] ?? payload['role'] ?? payload['roles'];
  const roles: AppRole[] = Array.isArray(rawRole)
    ? (rawRole.filter((r) => typeof r === 'string') as AppRole[])
    : typeof rawRole === 'string'
      ? [rawRole as AppRole]
      : [];

  const exp = typeof payload['exp'] === 'number' ? (payload['exp'] as number) : null;

  return {
    userId: pick(payload, CLAIM.nameId, 'nameid', 'sub'),
    username: pick(payload, CLAIM.name, 'unique_name', 'name'),
    email: pick(payload, CLAIM.email, 'email'),
    roles,
    exp,
  };
}

/** True when the token is missing/malformed or past its `exp` (with 10s skew). */
export function isTokenExpired(token: string): boolean {
  const claims = getClaims(token);
  if (!claims?.exp) return false; // no exp → treat as non-expiring, let the API 401 decide
  return Date.now() >= claims.exp * 1000 - 10_000;
}
