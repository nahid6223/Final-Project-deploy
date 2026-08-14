/** Standard English short month abbreviations, indexed 0 (Jan) … 11 (Dec). */
export const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/**
 * Format an ISO date as "MMM D" (e.g. "Dec 18", "Aug 19"), matching the
 * month-first short-date convention used elsewhere on the site. Returns '' for
 * missing/invalid input.
 */
export function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

/** True when the ISO date is strictly in the future (used to gate unreleased content). */
export function isFuture(iso?: string | null): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return !Number.isNaN(t) && t > Date.now();
}
