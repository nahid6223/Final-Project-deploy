import api from '../axiosConfig';
import type {
  GetWeeklyMovieResultDto,
  GetWeeklyCandidateDto,
  GetWeeklyMovieVoteDto,
  CreateWeeklyMovieVoteDto,
  Guid,
} from '@/types/api';

export const weeklyVoteService = {
  // IDOR-safe: no userId in body — derived from the JWT
  vote: (dto: CreateWeeklyMovieVoteDto) => api.post('/WeeklyMovieVotes', dto).then((r) => r.data),
  // Source of truth for the voted/locked state — derived from the JWT, DB-backed,
  // so it stays correct across server restarts and cleared local storage. Returns null
  // (200) when the current user hasn't voted this week.
  myCurrentVote: () =>
    api.get<GetWeeklyMovieVoteDto | null>('/WeeklyMovieVotes/mine/current').then((r) => r.data),
  results: () => api.get<GetWeeklyMovieResultDto[]>('/WeeklyMovieVotes/results').then((r) => r.data),
  currentResult: () =>
    api.get<GetWeeklyMovieResultDto | null>('/WeeklyMovieVotes/results/current').then((r) => r.data),
  // candidates GET still takes userId as a query param
  candidates: (userId: Guid) =>
    api.get<GetWeeklyCandidateDto[]>('/WeeklyMovieVotes/candidates', { params: { userId } }).then((r) => r.data),
};
