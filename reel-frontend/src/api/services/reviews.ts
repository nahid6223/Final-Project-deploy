import api from '../axiosConfig';
import type { PagedResult, GetReviewDto, CreateReviewDto, Guid } from '@/types/api';

interface Page {
  page?: number;
  pageSize?: number;
}

export const reviewsService = {
  create: (dto: CreateReviewDto) => api.post<GetReviewDto>('/Reviews', dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Reviews/${id}`).then((r) => r.data),
  byFilm: (filmId: Guid, params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>(`/films/${filmId}/reviews`, { params }).then((r) => r.data),
  bySeries: (seriesId: Guid, params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>(`/series/${seriesId}/reviews`, { params }).then((r) => r.data),
  mine: (params: Page = {}) =>
    api.get<PagedResult<GetReviewDto>>('/users/me/reviews', { params }).then((r) => r.data),
};
