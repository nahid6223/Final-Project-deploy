import api from '../axiosConfig';
import type {
  PagedResult,
  GetSeriesDto,
  SimilarSeriesDto,
  CreateSeriesDto,
  UpdateSeriesDto,
  FilmQuery,
  Guid,
} from '@/types/api';

// Series list shares the same query params as Films (categoryId, sortBy, page, pageSize)
export const seriesService = {
  list: (query: FilmQuery = {}) =>
    api.get<PagedResult<GetSeriesDto>>('/Series', { params: query }).then((r) => r.data),
  get: (id: Guid) => api.get<GetSeriesDto>(`/Series/${id}`).then((r) => r.data),
  similar: (seriesId: Guid) => api.get<SimilarSeriesDto[]>(`/Series/${seriesId}/similar`).then((r) => r.data),
  create: (dto: CreateSeriesDto) => api.post<GetSeriesDto>('/Series', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateSeriesDto) => api.put<GetSeriesDto>(`/Series/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Series/${id}`).then((r) => r.data),
};
