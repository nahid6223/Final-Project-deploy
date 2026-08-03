/** Compact relative time ("just now", "3m", "5h", "2d", "3w"), falling back to a
 *  short date for anything older than ~4 weeks. Used across social surfaces. */
export function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const secs = Math.max(0, (Date.now() - then) / 1000);
  if (secs < 45) return 'just now';
  const mins = secs / 60;
  if (mins < 60) return `${Math.floor(mins)}m`;
  const hours = mins / 60;
  if (hours < 24) return `${Math.floor(hours)}h`;
  const days = hours / 24;
  if (days < 7) return `${Math.floor(days)}d`;
  const weeks = days / 7;
  if (weeks < 4) return `${Math.floor(weeks)}w`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Format a duration (in ms) as a single largest unit: "2 days", "3 hours",
 *  "12 minutes", "45 seconds" (singular when 1). Mirrors the backend TimeSpanFormatter. */
export function humanizeDuration(ms: number): string {
  const secs = Math.max(0, Math.floor(ms / 1000));
  const unit = (value: number, noun: string) => `${value} ${noun}${value === 1 ? '' : 's'}`;
  if (secs >= 86400) return unit(Math.floor(secs / 86400), 'day');
  if (secs >= 3600) return unit(Math.floor(secs / 3600), 'hour');
  if (secs >= 60) return unit(Math.floor(secs / 60), 'minute');
  return unit(secs, 'second');
}
