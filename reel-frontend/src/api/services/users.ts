import api from '../axiosConfig';
import type {
  GetProfileDto,
  PublicProfileDto,
  UpdateProfileDto,
  NotificationPreferences,
  UpdateNotificationPreferencesDto,
  Guid,
  WrappedStatsDto,
  StatsScope,
  CompletedItemDto,
  CompletedContentType,
  CompletedSort,
  FollowUserDto,
  MinimalProfileDto,
  PagedResult,
} from '@/types/api';

export const usersService = {
  getMe: () => api.get<GetProfileDto>('/Users/me').then((r) => r.data),
  // Public profile by id (no auth); 404 → rejects, 403 → private (owns its own UX,
  // so `silent` keeps the global 403 toast away — ProfilePage handles it).
  getProfile: (userId: Guid) =>
    api.get<PublicProfileDto>(`/Users/${userId}/profile`, { silent: true }).then((r) => r.data),
  // Minimal identity — NOT privacy-gated; used to render + follow a private profile.
  minimalProfile: (userId: Guid) =>
    api.get<MinimalProfileDto>(`/Users/${userId}/minimal-profile`).then((r) => r.data),
  // Follow / unfollow — IDOR-safe: the follower is the JWT user (no id in the body).
  follow: (userId: Guid) => api.post(`/Users/${userId}/follow`).then((r) => r.data),
  unfollow: (userId: Guid) => api.delete(`/Users/${userId}/follow`).then((r) => r.data),
  followers: (userId: Guid, params: { page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<FollowUserDto>>(`/Users/${userId}/followers`, { params }).then((r) => r.data),
  following: (userId: Guid, params: { page?: number; pageSize?: number } = {}) =>
    api.get<PagedResult<FollowUserDto>>(`/Users/${userId}/following`, { params }).then((r) => r.data),
  updateMe: (dto: UpdateProfileDto) => api.put<GetProfileDto>('/Users/me', dto).then((r) => r.data),
  getNotificationPreferences: () =>
    api.get<NotificationPreferences>('/Users/me/notification-preferences').then((r) => r.data),
  updateNotificationPreferences: (dto: UpdateNotificationPreferencesDto) =>
    api.put<NotificationPreferences>('/Users/me/notification-preferences', dto).then((r) => r.data),
  // Wrapped-style stats for ANY user (public, no auth) — shown on that user's profile.
  getUserStats: (userId: Guid, scope: StatsScope, year?: number) =>
    api
      .get<WrappedStatsDto>(`/Users/${userId}/stats`, { params: { scope, year } })
      .then((r) => r.data),
  // Fully-completed films + series for ANY user (public), scope/filter/sort, paginated.
  getUserCompleted: (
    userId: Guid,
    scope: StatsScope,
    opts: {
      year?: number;
      page?: number;
      pageSize?: number;
      contentType?: CompletedContentType;
      sortBy?: CompletedSort;
      ratingFilter?: number;
    } = {},
  ) =>
    api
      .get<PagedResult<CompletedItemDto>>(`/Users/${userId}/completed`, {
        params: {
          scope,
          year: opts.year,
          page: opts.page ?? 1,
          pageSize: opts.pageSize ?? 20,
          contentType: opts.contentType,
          sortBy: opts.sortBy,
          ratingFilter: opts.ratingFilter,
        },
      })
      .then((r) => r.data),
};
