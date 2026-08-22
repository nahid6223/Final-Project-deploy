import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { watchHistoryService, watchlistService, reviewsService, invalidateQuests } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { Guid, GetWatchHistoryDto, CreateReviewDto } from '@/types/api';

/* ------------------------------ Watch history ------------------------------ */

/** The signed-in user's full watch history (used to derive watched-state/count). */
export function useWatchHistory() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['watch-history', userId],
    queryFn: () => watchHistoryService.byUser(userId!),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

/** Find the history row for a given film or episode. */
export function findWatchRow(
  rows: GetWatchHistoryDto[] | undefined,
  target: { filmId?: Guid; episodeId?: Guid },
): GetWatchHistoryDto | undefined {
  if (!rows) return undefined;
  if (target.filmId) return rows.find((r) => r.filmId === target.filmId);
  if (target.episodeId) return rows.find((r) => r.episodeId === target.episodeId);
  return undefined;
}

/**
 * Mark a film/episode watched or update its WatchCount. The backend REPLACES the
 * stored count (does not accumulate) and is IDOR-safe (userId from the JWT).
 * `progressMinutes` is set to the full runtime so the item reads as completed.
 */
export function useRecordWatch() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (input: {
      filmId?: Guid;
      episodeId?: Guid;
      durationMinutes?: number;
      watchCount: number;
    }) =>
      watchHistoryService.record({
        filmId: input.filmId ?? null,
        episodeId: input.episodeId ?? null,
        progressMinutes: input.durationMinutes ?? 0,
        isCompleted: true,
        watchCount: input.watchCount,
      }),
    onSuccess: () => invalidateWatchDerived(qc, userId),
  });
}

/** Un-mark a film/episode as watched (keeps the row + PositionSeconds). */
export function useUnwatch() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (input: { filmId?: Guid; episodeId?: Guid }) =>
      watchHistoryService.unwatch({ filmId: input.filmId ?? null, episodeId: input.episodeId ?? null }),
    onSuccess: () => invalidateWatchDerived(qc, userId),
  });
}

/** Everything derived from watch history — refreshed after any watched/unwatched change. */
function invalidateWatchDerived(qc: ReturnType<typeof useQueryClient>, userId: string | null) {
  qc.invalidateQueries({ queryKey: ['watch-history', userId] });
  qc.invalidateQueries({ queryKey: ['series-watch-state'] });
  qc.invalidateQueries({ queryKey: ['wrapped-stats'] });
  qc.invalidateQueries({ queryKey: ['continue-watching'] });
  qc.invalidateQueries({ queryKey: ['in-progress-series'] });
  qc.invalidateQueries({ queryKey: ['completed'] });
  // A completion is what advances the daily-watch streak server-side, so the navbar StreakBadge
  // and the /streak page must refetch immediately instead of waiting out their 60s staleTime.
  // Prefix-scoped to the user; ['watch-dates', userId] / ['watched-on', userId] partial-match every
  // cached date range/day, so a freshly-watched day lights up on the /streak calendar right away.
  qc.invalidateQueries({ queryKey: ['streak-status', userId] });
  qc.invalidateQueries({ queryKey: ['watch-dates', userId] });
  qc.invalidateQueries({ queryKey: ['watched-on', userId] });
  // Watching drives the FilmsWatched / SeriesCompleted / CountriesUnlocked / WeeklyWinnerWatch quests.
  invalidateQuests(qc);
  // Discover's "Unwatched only" filter is computed server-side, so its listing must refetch
  // when the watched set changes. These prefixes cover the Discover Films/Series lists
  // (['films', query] / ['series', query]); Home shelves and series-detail share the prefix
  // and refetch harmlessly (their output is unaffected by watched-state).
  qc.invalidateQueries({ queryKey: ['films'] });
  qc.invalidateQueries({ queryKey: ['series'] });
}

/* --------------------------- Episode-level tracking --------------------------- */

/** Current aggregate watched state for a series ({ total, watched }). */
export function useSeriesWatchState(seriesId: Guid | undefined) {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['series-watch-state', userId, seriesId],
    queryFn: () => watchHistoryService.seriesWatchState(seriesId!),
    enabled: !!userId && !!seriesId,
    staleTime: 15_000,
  });
}

/** Flip a single episode's watched state. */
export function useToggleEpisode() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (episodeId: Guid) => watchHistoryService.toggleEpisode(episodeId),
    onSuccess: () => invalidateWatchDerived(qc, userId),
  });
}

/** Bulk mark/unmark every episode in a season. */
export function useSetSeasonWatched() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ seasonId, watched }: { seasonId: Guid; watched: boolean }) =>
      watchHistoryService.setSeasonWatched(seasonId, watched),
    onSuccess: () => invalidateWatchDerived(qc, userId),
  });
}

/** Bulk mark/unmark every episode across all seasons of a series. */
export function useSetSeriesWatched() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ seriesId, watched }: { seriesId: Guid; watched: boolean }) =>
      watchHistoryService.setSeriesWatched(seriesId, watched),
    onSuccess: () => invalidateWatchDerived(qc, userId),
  });
}

/* -------------------------------- Watchlist -------------------------------- */

export function useFilmWatchlist() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['film-watchlist', userId],
    queryFn: () => watchlistService.films(),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

export function useSeriesWatchlist() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['series-watchlist', userId],
    queryFn: () => watchlistService.series(),
    enabled: !!userId,
    staleTime: 30_000,
  });
}

export function useToggleFilmWatchlist() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ filmId, inList }: { filmId: Guid; inList: boolean }) =>
      inList ? watchlistService.removeFilm(filmId) : watchlistService.addFilm(filmId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['film-watchlist', userId] }); invalidateQuests(qc); },
  });
}

export function useToggleSeriesWatchlist() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ seriesId, inList }: { seriesId: Guid; inList: boolean }) =>
      inList ? watchlistService.removeSeries(seriesId) : watchlistService.addSeries(seriesId),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['series-watchlist', userId] }); invalidateQuests(qc); },
  });
}

/* --------------------------------- Reviews --------------------------------- */

/** The signed-in user's own review for a single title (or null), for pre-filling
 *  the "Your Review" editor. Keyed by content so it refreshes per title. */
export function useMyReview(target: { filmId?: Guid; seriesId?: Guid }) {
  const userId = useCurrentUserId();
  const contentId = target.filmId ?? target.seriesId;
  return useQuery({
    queryKey: ['my-review', userId, contentId],
    queryFn: () => reviewsService.mineForContent(target),
    enabled: !!userId && !!contentId,
    staleTime: 30_000,
  });
}

/**
 * Create-or-update the caller's review (backend upserts on the unique
 * user+content constraint). Refreshes the pre-fill query, the profile reviews
 * list, and the affected title so its recalculated ReelRating shows through.
 */
export function useSaveReview() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: (dto: CreateReviewDto) => reviewsService.save(dto),
    onSuccess: (_data, dto) => {
      const contentId = dto.filmId ?? dto.seriesId;
      qc.invalidateQueries({ queryKey: ['my-review', userId, contentId] });
      qc.invalidateQueries({ queryKey: ['user-reviews'] });
      if (dto.filmId) qc.invalidateQueries({ queryKey: ['film', dto.filmId] });
      if (dto.seriesId) qc.invalidateQueries({ queryKey: ['series', dto.seriesId] });
      // Writing a review completes the one-time "Critic's debut" quest.
      invalidateQuests(qc);
    },
  });
}
