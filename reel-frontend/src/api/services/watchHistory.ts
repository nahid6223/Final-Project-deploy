import api from '../axiosConfig';
import type {
  GetWatchHistoryDto,
  WatchSummaryDto,
  GenreStatDto,
  ContinueWatchingDto,
  CreateWatchHistoryDto,
  SaveProgressDto,
  UnwatchDto,
  EpisodeWatchStateDto,
  BulkWatchStateDto,
  WatchedTitleDto,
  Guid,
} from '@/types/api';

// GET endpoints still take userId in the path — caller passes its own JWT userId.
export const watchHistoryService = {
  byUser: (userId: Guid) => api.get<GetWatchHistoryDto[]>(`/WatchHistories/user/${userId}`).then((r) => r.data),
  totalMinutes: (userId: Guid) =>
    api.get<number>(`/WatchHistories/user/${userId}/total-minutes`).then((r) => r.data),
  genreStats: (userId: Guid) =>
    api.get<GenreStatDto[]>(`/WatchHistories/user/${userId}/genre-stats`).then((r) => r.data),
  summary: (userId: Guid) => api.get<WatchSummaryDto>(`/WatchHistories/user/${userId}/summary`).then((r) => r.data),
  continueWatching: (userId: Guid, take = 20) =>
    api
      .get<ContinueWatchingDto[]>(`/WatchHistories/user/${userId}/continue-watching`, { params: { take } })
      .then((r) => r.data),
  // IDOR-safe (userId from JWT): position-based continue-watching for the current user.
  continueWatchingMe: (take = 20) =>
    api.get<ContinueWatchingDto[]>('/WatchHistories/me/continue-watching', { params: { take } }).then((r) => r.data),
  // IDOR-safe (userId from JWT): distinct dates (yyyy-MM-dd, UTC) the current user completed something.
  // Pass { from, to } (yyyy-MM-dd, both inclusive) for an explicit window (e.g. a calendar month), or
  // { days } for the last-N-days window.
  watchDatesMe: (params: { days?: number; from?: string; to?: string }) =>
    api.get<string[]>('/WatchHistories/me/watch-dates', { params }).then((r) => r.data),
  // Titles (films/episodes) the current user completed on a specific day (yyyy-MM-dd, UTC).
  watchedOnMe: (date: string) =>
    api.get<WatchedTitleDto[]>('/WatchHistories/me/watched-on', { params: { date } }).then((r) => r.data),
  // IDOR-safe: no userId in body — derived from the JWT
  record: (dto: CreateWatchHistoryDto) => api.post('/WatchHistories', dto).then((r) => r.data),
  // Silent playback-position save (PositionSeconds only; never IsCompleted/WatchCount).
  // `silent` opts out of the global error toast / 401 redirect — failures are ignored.
  saveProgress: (dto: SaveProgressDto) =>
    api.post('/WatchHistories/progress', dto, { silent: true }).then((r) => r.data),
  // Un-mark watched (IsCompleted=false, WatchCount=0; keeps the row + PositionSeconds).
  unwatch: (dto: UnwatchDto) => api.post('/WatchHistories/unwatch', dto).then((r) => r.data),

  // ---- Episode-level tracking (series detail). IDOR-safe: userId from JWT. ----
  toggleEpisode: (episodeId: Guid) =>
    api.post<EpisodeWatchStateDto>(`/WatchHistories/episode/${episodeId}/toggle`).then((r) => r.data),
  setSeasonWatched: (seasonId: Guid, watched: boolean) =>
    api.post<BulkWatchStateDto>(`/WatchHistories/season/${seasonId}/toggle`, { watched }).then((r) => r.data),
  setSeriesWatched: (seriesId: Guid, watched: boolean) =>
    api.post<BulkWatchStateDto>(`/WatchHistories/series/${seriesId}/toggle`, { watched }).then((r) => r.data),
  seriesWatchState: (seriesId: Guid) =>
    api.get<BulkWatchStateDto>(`/WatchHistories/me/series/${seriesId}/state`).then((r) => r.data),
};
