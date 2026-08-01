import api from '../axiosConfig';
import type { PagedResult, GetReviewDto, CreateReviewDto, Guid } from '@/types/api';

interface Page {
  page?: number;
  pageSize?: number;
}

export const reviewsService = {
  // Create-or-update: the backend upserts on the unique (user, content) constraint.
  save: (dto: CreateReviewDto) => api.post<GetReviewDto>('/Reviews', dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Reviews/${id}`).then((r) => r.data),
  byFilm: (filmId: Guid, params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>(`/films/${filmId}/reviews`, { params }).then((r) => r.data),
  bySeries: (seriesId: Guid, params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>(`/series/${seriesId}/reviews`, { params }).then((r) => r.data),
  mine: (params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>('/users/me/reviews', { params }).then((r) => r.data),
  // The signed-in user's own review for one title (or null) — pre-fills the editor.
  mineForContent: (target: { filmId?: Guid; seriesId?: Guid }) =>
    api.get<GetReviewDto | null>('/Reviews/mine', { params: target }).then((r) => r.data),
  // Any user's reviews (public) — shown on their profile.
  byUser: (userId: Guid, params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>(`/users/${userId}/reviews`, { params }).then((r) => r.data),
};
