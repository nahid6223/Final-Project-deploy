import api from '../axiosConfig';
import type { GetDuelDto, CreateDuelDto, CreateDuelVoteDto, Guid } from '@/types/api';

export const duelsService = {
  byTournament: (tournamentId: Guid) =>
    api.get<GetDuelDto[]>(`/Duels/tournament/${tournamentId}`).then((r) => r.data),
  activeToday: (tournamentId: Guid) =>
    api.get<GetDuelDto[]>(`/Duels/tournament/${tournamentId}/active-today`).then((r) => r.data),
  create: (dto: CreateDuelDto) => api.post<GetDuelDto>('/Duels', dto).then((r) => r.data),
  // IDOR-safe: userId derived server-side from the JWT — never send it
  vote: (dto: CreateDuelVoteDto) => api.post('/Duels/vote', dto).then((r) => r.data),
};
