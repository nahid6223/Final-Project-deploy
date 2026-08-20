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
  /** Films: the watch-history row is completed. Series: FULLY watched (every
   *  episode completed). A partially-watched series is `watched: false` and is
   *  surfaced via completedEpisodes/totalEpisodes instead (the "In Progress" tab). */
  watched: boolean;
  /** Series only — completed episodes for this series (0 when none). */
  completedEpisodes?: number;
  /** Series only — total episodes in the catalog for this series. */
  totalEpisodes?: number;
}

/** Single source of truth for how a catalog item buckets in the country panel AND the
 *  globe tooltip: films are binary (watched/unwatched); series split three ways by
 *  completed vs total episodes — fully watched, partially watched (In Progress), none. */
export function catalogItemStatus(i: CatalogItem): 'watched' | 'inprogress' | 'unwatched' {
  if (i.type === 'Series' && (i.totalEpisodes ?? 0) > 0) {
    const done = i.completedEpisodes ?? 0;
    if (done === 0) return 'unwatched';
    if (done >= (i.totalEpisodes ?? 0)) return 'watched';
    return 'inprogress';
  }
  return i.watched ? 'watched' : 'unwatched';
}

/**
 * The backend has no country-filtered catalog endpoint, so we fetch films/series
 * (the API has no country param — only categoryId/sortBy) and group them by
 * `countryName` client-side. Films are marked watched from the user's watch
 * history (which carries filmId); a series counts as watched once the user has
 * completed at least one of its episodes (history rows carry seriesId), so the
 * heatmap weight matches the backend's distinct-title-per-country "most watched"
 * metric — a binged series counts once for its country, not once per episode.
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

  const { byCountry, completedByCountry, watchedByCountry, inProgressByCountry, filmsById } = useMemo(() => {
    // "completed" titles feed the heatmap: a film row flagged isCompleted, or a
    // series with >=1 completed episode (dedup by seriesId so a binged series counts
    // once — matching the backend's distinct-title "most watched" weighting).
    const completedFilmIds = new Set(
      (history.data ?? []).filter((h) => h.filmId && h.isCompleted).map((h) => h.filmId as string),
    );
    // seriesId → number of completed episodes (drives fully/partial/none buckets).
    const completedEpisodesBySeries = new Map<string, number>();
    (history.data ?? []).forEach((h) => {
      if (h.seriesId && h.episodeId && h.isCompleted)
        completedEpisodesBySeries.set(h.seriesId, (completedEpisodesBySeries.get(h.seriesId) ?? 0) + 1);
    });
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
    (series.data?.items ?? []).forEach((s: GetSeriesDto) => {
      const key = canonName(s.countryName);
      const completedEpisodes = completedEpisodesBySeries.get(s.id) ?? 0;
      const totalEpisodes = s.episodesCount;
      const hasProgress = completedEpisodes > 0; // >=1 episode → counts toward heatmap
      const fullyWatched = totalEpisodes > 0 && completedEpisodes >= totalEpisodes;
      push(key, {
        id: s.id,
        title: s.title,
        posterUrl: s.posterUrl,
        type: 'Series',
        rating: s.imdbRating ?? s.reelRating,
        watched: fullyWatched,
        completedEpisodes,
        totalEpisodes,
      });
      // Heatmap weight is unchanged: any started series counts once for its country
      // (matches the backend distinct-title "most watched" metric), independent of
      // the panel's fully/partial "watched" distinction.
      if (hasProgress) counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    // Per country: FULLY-watched titles and IN-PROGRESS titles. Both go through
    // catalogItemStatus() — the same bucketing CountryPanel's tabs use — so the tooltip
    // and the panel's Watched / In Progress tabs always agree. (completedByCountry stays
    // any-progress, driving heatmap intensity.)
    const watchedTitles = new Map<string, number>();
    const inProgressTitles = new Map<string, number>();
    for (const [key, list] of map) {
      watchedTitles.set(key, list.filter((i) => catalogItemStatus(i) === 'watched').length);
      inProgressTitles.set(key, list.filter((i) => catalogItemStatus(i) === 'inprogress').length);
    }
    return {
      byCountry: map,
      completedByCountry: counts,
      watchedByCountry: watchedTitles,
      inProgressByCountry: inProgressTitles,
      filmsById,
    };
  }, [films.data, series.data, history.data]);

  return {
    byCountry,
    /** canonName(countryName) → number of started titles: films completed + series
     *  with >=1 completed episode (heatmap intensity). */
    completedByCountry,
    /** canonName(countryName) → FULLY-watched titles (films completed, series with
     *  all episodes completed). Backs the tooltip; matches the panel's Watched tab. */
    watchedByCountry,
    /** canonName(countryName) → partially-watched series (In Progress). Backs the
     *  tooltip; matches the panel's In Progress tab. */
    inProgressByCountry,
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
