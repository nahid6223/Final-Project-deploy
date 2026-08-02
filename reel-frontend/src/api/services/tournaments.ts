import { AxiosError } from 'axios';
import api from '../axiosConfig';
import type { GetTournamentDto, CreateTournamentDto, StartTournamentDto, Guid } from '@/types/api';

export const tournamentsService = {
  list: () => api.get<GetTournamentDto[]>('/Tournaments').then((r) => r.data),
  /**
   * GET /Tournaments/active returns a SINGLE tournament (200) or 404 when none is
   * live. Normalize to `GetTournamentDto | null` and swallow the 404 so it reads
   * as "no active tournament" rather than a query error.
   */
  active: () =>
    api
      .get<GetTournamentDto>('/Tournaments/active')
      .then((r) => r.data)
      .catch((err: AxiosError) => {
        if (err.response?.status === 404) return null;
        throw err;
      }),
  create: (dto: CreateTournamentDto) => api.post<GetTournamentDto>('/Tournaments', dto).then((r) => r.data),
  // Admin: auto-build a new tournament (top films → shuffled Round 1). Body optional.
  start: (dto: StartTournamentDto = {}) => api.post<GetTournamentDto>('/Tournaments/start', dto).then((r) => r.data),
  // Admin: end/deactivate a tournament so a new one can be started.
  cancel: (id: Guid) => api.post(`/Tournaments/${id}/cancel`).then((r) => r.data),
  // Admin: permanently delete a non-active tournament (and its duels/votes).
  remove: (id: Guid) => api.delete(`/Tournaments/${id}`).then((r) => r.data),
};
