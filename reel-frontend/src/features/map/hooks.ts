import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { countriesService, filmsService, seriesService, watchHistoryService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { canonName } from './worldGeo';
import type { GetFilmDto, GetSeriesDto } from '@/types/api';

/** Countries with the current user's unlock status (map is a protected route). */
export function useCountriesWithUnlock() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['countries', 'unlock', userId],
    queryFn: () => countriesService.withUnlockStatus(userId!),
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
}

export function useMapStats() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['countries', 'map-stats', userId],
    queryFn: () => countriesService.mapStats(userId!),
    enabled: !!userId,
    staleTime: 5 * 60_000,
  });
}

export interface CatalogItem {
  id: string;
  title: string;
  posterUrl?: string | null;
  type: 'Film' | 'Series';
  rating?: number | null;
  watched: boolean;
}

/**
 * The backend has no country-filtered catalog endpoint, so we fetch films/series
 * (the API has no country param — only categoryId/sortBy) and group them by
 * `countryName` client-side. Films are marked watched from the user's watch
 * history (which carries filmId); series watched-state isn't derivable from the
 * episode-level history, so they default to unwatched.
 */
export function useCountryCatalog() {
  const userId = useCurrentUserId();

  const films = useQuery({
    queryKey: ['films', { page: 1, pageSize: 200 }],
    queryFn: () => filmsService.list({ page: 1, pageSize: 200 }),
    staleTime: 5 * 60_000,
  });
  const series = useQuery({
    queryKey: ['series', { page: 1, pageSize: 200 }],
    queryFn: () => seriesService.list({ page: 1, pageSize: 200 }),
    staleTime: 5 * 60_000,
  });
  const history = useQuery({
    queryKey: ['watch-history', userId],
    queryFn: () => watchHistoryService.byUser(userId!),
    enabled: !!userId,
    staleTime: 60_000,
  });

  const { byCountry, completedByCountry, filmsById } = useMemo(() => {
    // "completed" = a film watch-history row flagged isCompleted. Series completion
    // isn't derivable (history is episode-level), so only films feed the heatmap.
    const completedFilmIds = new Set(
      (history.data ?? []).filter((h) => h.filmId && h.isCompleted).map((h) => h.filmId as string),
    );
    const map = new Map<string, CatalogItem[]>();
    const counts = new Map<string, number>();
    // full film DTOs keyed by id, so a clicked film tile can open the FilmModal
    // instantly from already-loaded data (no extra fetch)
    const filmsById = new Map<string, GetFilmDto>();
    const push = (key: string, item: CatalogItem) => {
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    };
    (films.data?.items ?? []).forEach((f: GetFilmDto) => {
      const key = canonName(f.countryName);
      const watched = completedFilmIds.has(f.id);
      filmsById.set(f.id, f);
      push(key, {
        id: f.id,
        title: f.title,
        posterUrl: f.posterUrl,
        type: 'Film',
        rating: f.imdbRating ?? f.reelRating,
        watched,
      });
      if (watched) counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    (series.data?.items ?? []).forEach((s: GetSeriesDto) =>
      push(canonName(s.countryName), {
        id: s.id,
        title: s.title,
        posterUrl: s.posterUrl,
        type: 'Series',
        rating: s.imdbRating ?? s.reelRating,
        watched: false,
      }),
    );
    return { byCountry: map, completedByCountry: counts, filmsById };
  }, [films.data, series.data, history.data]);

  return {
    byCountry,
    /** canonName(countryName) → number of completed films (heatmap intensity). */
    completedByCountry,
    /** filmId → full GetFilmDto, for opening the FilmModal from a catalog tile. */
    filmsById,
    isLoading: films.isLoading || series.isLoading,
  };
}

/**
 * Heatmap tiers (GitHub-contribution style). Intensity grows with completed
 * films from a country; 0 completed stays dim (tier 0) unless the backend still
 * reports the country unlocked, in which case it gets the faintest lit tier.
 */
export const HEAT_TIERS = 4; // tiers 1..4 above the dim tier 0
export function heatTier(completed: number, isUnlocked = false): number {
  if (completed >= 7) return 4;
  if (completed >= 4) return 3;
  if (completed >= 2) return 2;
  if (completed >= 1) return 1;
  return isUnlocked ? 1 : 0;
}
