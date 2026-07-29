/**
 * Normalize poster/backdrop URLs. Seed data may store either a full TMDB URL or
 * a bare path (`/abc.jpg`); this returns a usable absolute URL either way.
 */
const TMDB_IMG = 'https://image.tmdb.org/t/p';

export function posterUrl(url?: string | null, size: 'w342' | 'w500' | 'w780' | 'original' = 'w500'): string | undefined {
  if (!url) return undefined;
  if (/^https?:\/\//i.test(url)) return url;
  return `${TMDB_IMG}/${size}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** Year from an ISO date string. */
export function year(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : String(d.getFullYear());
}

/** "2h 14m" from a minute count. */
export function runtime(minutes?: number | null): string {
  if (!minutes || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
