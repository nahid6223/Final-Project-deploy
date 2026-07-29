import { AxiosError } from 'axios';
import api from '../axiosConfig';
import type { GetTournamentDto, CreateTournamentDto } from '@/types/api';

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
};
