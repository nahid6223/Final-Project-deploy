import api from '../axiosConfig';
import type {
  GetCountryDto,
  GetCountryWithUnlockStatusDto,
  MapStatsDto,
  CreateCountryDto,
  UpdateCountryDto,
  Guid,
} from '@/types/api';

export const countriesService = {
  list: () => api.get<GetCountryDto[]>('/Countries').then((r) => r.data),
  get: (id: Guid) => api.get<GetCountryDto>(`/Countries/${id}`).then((r) => r.data),
  create: (dto: CreateCountryDto) => api.post<GetCountryDto>('/Countries', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateCountryDto) => api.put<GetCountryDto>(`/Countries/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Countries/${id}`).then((r) => r.data),

  // map module — userId supplied by the caller from the JWT
  withUnlockStatus: (userId: Guid) =>
    api.get<GetCountryWithUnlockStatusDto[]>(`/Countries/with-unlock-status/${userId}`).then((r) => r.data),
  mapStats: (userId: Guid) => api.get<MapStatsDto>(`/Countries/map-stats/${userId}`).then((r) => r.data),
};
