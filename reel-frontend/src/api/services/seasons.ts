import api from '../axiosConfig';
import type { GetSeasonDto, CreateSeasonRequestDto, Guid } from '@/types/api';

export const seasonsService = {
  listBySeries: (seriesId: Guid) =>
    api.get<GetSeasonDto[]>(`/series/${seriesId}/seasons`).then((r) => r.data),
  create: (seriesId: Guid, dto: CreateSeasonRequestDto) =>
    api.post<GetSeasonDto>(`/series/${seriesId}/seasons`, dto).then((r) => r.data),
  get: (id: Guid) => api.get<GetSeasonDto>(`/seasons/${id}`).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/seasons/${id}`).then((r) => r.data),
};
