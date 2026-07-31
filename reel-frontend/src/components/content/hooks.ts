import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { watchHistoryService, watchlistService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { Guid, GetWatchHistoryDto } from '@/types/api';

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
  qc.invalidateQueries({ queryKey: ['wrapped-stats'] });
  qc.invalidateQueries({ queryKey: ['continue-watching'] });
  qc.invalidateQueries({ queryKey: ['in-progress-series'] });
  qc.invalidateQueries({ queryKey: ['completed'] });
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['film-watchlist', userId] }),
  });
}

export function useToggleSeriesWatchlist() {
  const qc = useQueryClient();
  const userId = useCurrentUserId();
  return useMutation({
    mutationFn: ({ seriesId, inList }: { seriesId: Guid; inList: boolean }) =>
      inList ? watchlistService.removeSeries(seriesId) : watchlistService.addSeries(seriesId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['series-watchlist', userId] }),
  });
}
