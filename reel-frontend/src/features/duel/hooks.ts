import { useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  tournamentsService,
  duelsService,
  filmsService,
  weeklyVoteService,
} from '@/api/services';
import { queryClient } from '@/lib/queryClient';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { CreateDuelVoteDto, CreateWeeklyMovieVoteDto, GetFilmDto } from '@/types/api';

export function useTournaments() {
  return useQuery({ queryKey: ['tournaments'], queryFn: tournamentsService.list, staleTime: 5 * 60_000 });
}

/**
 * The most recently completed tournament — i.e. the reigning Duel champion. A
 * tournament is "completed" once it has a WinnerFilmId; we take the latest by
 * end date. Returns `null` (not undefined) once loaded with no completed
 * tournament, so widgets can cleanly render nothing.
 */
export function useLatestChampion() {
  const q = useTournaments();
  const champion = useMemo(() => {
    const completed = (q.data ?? []).filter((t) => t.winnerFilmId);
    completed.sort((a, b) => +new Date(b.endDate) - +new Date(a.endDate));
    return completed[0] ?? null;
  }, [q.data]);
  return { champion, isLoading: q.isLoading };
}
/**
 * The single currently-live tournament (or null). Kept fresh — always refetches
 * on mount and window focus — so a tournament that becomes active (or is created
 * directly in the DB) shows up without a hard reload, instead of a cached "none".
 */
export function useActiveTournament() {
  return useQuery({
    queryKey: ['tournaments', 'active'],
    queryFn: tournamentsService.active,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}
export function useTournamentDuels(tournamentId?: string) {
  return useQuery({
    queryKey: ['duels', 'tournament', tournamentId],
    queryFn: () => duelsService.byTournament(tournamentId!),
    enabled: !!tournamentId,
    staleTime: 30_000,
  });
}
export function useActiveDuels(tournamentId?: string) {
  return useQuery({
    queryKey: ['duels', 'active-today', tournamentId],
    queryFn: () => duelsService.activeToday(tournamentId!),
    enabled: !!tournamentId,
    staleTime: 30_000,
  });
}

/** Duel DTOs carry only film titles — join posters from the Films list by id. */
export function useFilmPosterMap() {
  const q = useQuery({
    queryKey: ['films', { page: 1, pageSize: 200 }],
    queryFn: () => filmsService.list({ page: 1, pageSize: 200 }),
    staleTime: 5 * 60_000,
  });
  return useMemo(() => {
    const m = new Map<string, GetFilmDto>();
    (q.data?.items ?? []).forEach((f) => m.set(f.id, f));
    return m;
  }, [q.data]);
}

/**
 * The signed-in user's voted duel ids for a tournament (as a Set). SOLE source of
 * truth for the voted/locked state — keyed by userId and always refetched on mount,
 * so switching accounts on the same browser never inherits the previous user's
 * locks, and the state survives refreshes / cleared local storage. Mirrors
 * useMyWeeklyVote.
 */
export function useMyDuelVotes(tournamentId?: string) {
  const userId = useCurrentUserId();
  const q = useQuery({
    queryKey: ['duels', 'mine', userId, tournamentId],
    queryFn: () => duelsService.myVotes(tournamentId!),
    enabled: !!userId && !!tournamentId,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
  return useMemo(() => new Set(q.data ?? []), [q.data]);
}

export function useVoteDuel() {
  return useMutation({
    mutationFn: (dto: CreateDuelVoteDto) => duelsService.vote(dto),
    // Refresh public duel data AND the user's own voted-set from the DB.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['duels'] }),
  });
}

/* ------------------------------ Movie of the Week ------------------------------ */
export function useWeeklyResults() {
  return useQuery({ queryKey: ['weekly', 'results'], queryFn: weeklyVoteService.results, staleTime: 5 * 60_000 });
}
export function useCurrentWeekly() {
  return useQuery({ queryKey: ['weekly', 'current'], queryFn: weeklyVoteService.currentResult, staleTime: 60_000 });
}
export function useWeeklyCandidates() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['weekly', 'candidates', userId],
    queryFn: () => weeklyVoteService.candidates(userId!),
    enabled: !!userId,
    staleTime: 60_000,
  });
}
/**
 * The current user's vote for this week (or null). This is the SOLE source of
 * truth for the voted/locked state — it always refetches on mount so the correct
 * state is restored from the DB after a server restart, refresh, or cleared cache,
 * instead of trusting a stale local value.
 */
export function useMyWeeklyVote() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['weekly', 'mine', userId],
    queryFn: weeklyVoteService.myCurrentVote,
    enabled: !!userId,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });
}
export function useVoteWeekly() {
  return useMutation({
    mutationFn: (dto: CreateWeeklyMovieVoteDto) => weeklyVoteService.vote(dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['weekly'] }),
  });
}
