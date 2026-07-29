/**
 * Minimal className combiner — joins truthy strings with a space.
 * (Kept dependency-free; swap for clsx+tailwind-merge later if class conflicts appear.)
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
