import api from '../axiosConfig';
import type { GetEpisodeDto, CreateEpisodeDto, UpdateEpisodeDto, Guid } from '@/types/api';

export const episodesService = {
  listBySeason: (seasonId: Guid) =>
    api.get<GetEpisodeDto[]>(`/seasons/${seasonId}/episodes`).then((r) => r.data),
  create: (seasonId: Guid, dto: CreateEpisodeDto) =>
    api.post<GetEpisodeDto>(`/seasons/${seasonId}/episodes`, dto).then((r) => r.data),
  get: (id: Guid) => api.get<GetEpisodeDto>(`/episodes/${id}`).then((r) => r.data),
  update: (id: Guid, dto: UpdateEpisodeDto) => api.put<GetEpisodeDto>(`/episodes/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/episodes/${id}`).then((r) => r.data),
};
