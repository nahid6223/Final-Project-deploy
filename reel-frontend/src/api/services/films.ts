import api from '../axiosConfig';
import type {
  PagedResult,
  GetFilmDto,
  SimilarFilmDto,
  CollectionDto,
  CreateFilmDto,
  UpdateFilmDto,
  FilmQuery,
  Guid,
} from '@/types/api';

export const filmsService = {
  list: (query: FilmQuery = {}) =>
    api.get<PagedResult<GetFilmDto>>('/Films', { params: query }).then((r) => r.data),
  get: (id: Guid) => api.get<GetFilmDto>(`/Films/${id}`).then((r) => r.data),
  similar: (filmId: Guid) => api.get<SimilarFilmDto[]>(`/Films/${filmId}/similar`).then((r) => r.data),
  // 204 (standalone film / <2 catalog entries) → null, so callers can skip the section.
  collection: (filmId: Guid) =>
    api.get<CollectionDto>(`/Films/${filmId}/collection`).then((r) => (r.status === 204 ? null : r.data)),
  create: (dto: CreateFilmDto) => api.post<GetFilmDto>('/Films', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateFilmDto) => api.put<GetFilmDto>(`/Films/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Films/${id}`).then((r) => r.data),
};
