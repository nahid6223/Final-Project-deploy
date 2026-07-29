import api from '../axiosConfig';
import type {
  PagedResult,
  ActorListItemDto,
  GetActorDto,
  CreateActorDto,
  UpdateActorDto,
  AddCastDto,
  CastMemberDto,
  ActorQuery,
  Guid,
} from '@/types/api';

export const actorsService = {
  list: (query: ActorQuery = {}) =>
    api.get<PagedResult<ActorListItemDto>>('/Actors', { params: query }).then((r) => r.data),
  get: (id: Guid) => api.get<GetActorDto>(`/Actors/${id}`).then((r) => r.data),
  create: (dto: CreateActorDto) => api.post<GetActorDto>('/Actors', dto).then((r) => r.data),
  update: (id: Guid, dto: UpdateActorDto) => api.put<GetActorDto>(`/Actors/${id}`, dto).then((r) => r.data),
  remove: (id: Guid) => api.delete(`/Actors/${id}`).then((r) => r.data),

  // cast assignment (Admin)
  filmCast: (filmId: Guid) => api.get<CastMemberDto[]>(`/films/${filmId}/cast`).then((r) => r.data),
  addFilmCast: (filmId: Guid, dto: AddCastDto) => api.post(`/films/${filmId}/cast`, dto).then((r) => r.data),
  removeFilmCast: (filmId: Guid, actorId: Guid) => api.delete(`/films/${filmId}/cast/${actorId}`).then((r) => r.data),
  seriesCast: (seriesId: Guid) => api.get<CastMemberDto[]>(`/series/${seriesId}/cast`).then((r) => r.data),
  addSeriesCast: (seriesId: Guid, dto: AddCastDto) => api.post(`/series/${seriesId}/cast`, dto).then((r) => r.data),
  removeSeriesCast: (seriesId: Guid, actorId: Guid) =>
    api.delete(`/series/${seriesId}/cast/${actorId}`).then((r) => r.data),
};
