import { useQuery } from '@tanstack/react-query';
import { usersService, watchHistoryService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';

/** The signed-in user's streak state (current/longest/lastWatch/freeze). */
export function useStreakStatus() {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['streak-status', userId],
    queryFn: () => usersService.getStreakStatus(),
    enabled: !!userId,
    staleTime: 60_000,
  });
}

/** Distinct dates (yyyy-MM-dd, UTC) the user completed something within [from, to] (both inclusive). */
export function useWatchDates(from: string, to: string) {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['watch-dates', userId, from, to],
    queryFn: () => watchHistoryService.watchDatesMe({ from, to }),
    enabled: !!userId && !!from && !!to,
    staleTime: 60_000,
  });
}

/** Titles the user completed on a specific day (yyyy-MM-dd); only fetched when a day is passed. */
export function useWatchedOn(date: string | null) {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['watched-on', userId, date],
    queryFn: () => watchHistoryService.watchedOnMe(date!),
    enabled: !!userId && !!date,
    staleTime: 60_000,
  });
}
