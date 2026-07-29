import { useAuthStore } from '@/store/authStore';

/**
 * The current user's id, decoded from the JWT. Needed for the GET endpoints that
 * still take a userId in the path/query (watch history, inventory, map, weekly
 * candidates). Returns null when unauthenticated.
 */
export function useCurrentUserId(): string | null {
  return useAuthStore((s) => s.user?.id ?? null);
}
