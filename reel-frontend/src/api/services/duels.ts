import api from '../axiosConfig';
import type { GetDuelDto, CreateDuelDto, CreateDuelVoteDto, UpdateDuelMatchupDto, Guid } from '@/types/api';

export const duelsService = {
  byTournament: (tournamentId: Guid) =>
    api.get<GetDuelDto[]>(`/Duels/tournament/${tournamentId}`).then((r) => r.data),
  // Source of truth for the voted/locked state — the JWT user's voted duel ids in
  // this tournament. DB-backed + userId-scoped, so it can't leak between accounts.
  myVotes: (tournamentId: Guid) =>
    api.get<Guid[]>(`/Duels/tournament/${tournamentId}/my-votes`).then((r) => r.data),
  activeToday: (tournamentId: Guid) =>
    api.get<GetDuelDto[]>(`/Duels/tournament/${tournamentId}/active-today`).then((r) => r.data),
  create: (dto: CreateDuelDto) => api.post<GetDuelDto>('/Duels', dto).then((r) => r.data),
  // IDOR-safe: userId derived server-side from the JWT — never send it
  vote: (dto: CreateDuelVoteDto) => api.post('/Duels/vote', dto).then((r) => r.data),
  // Admin: swap a film in a Round 1 matchup (only before it has received votes).
  updateMatchup: (duelId: Guid, dto: UpdateDuelMatchupDto) =>
    api.put<GetDuelDto>(`/Duels/${duelId}/matchup`, dto).then((r) => r.data),
};
