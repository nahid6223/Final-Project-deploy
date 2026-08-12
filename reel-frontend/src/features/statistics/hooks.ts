import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { usersService } from '@/api/services';
import type { CompletedContentType, CompletedSort, Guid, StatsScope } from '@/types/api';

/** Wrapped-style stats for a given profile owner, scoped to this year or all time. */
export function useWrappedStats(userId: Guid | undefined, scope: StatsScope) {
  return useQuery({
    queryKey: ['wrapped-stats', userId, scope],
    queryFn: () => usersService.getUserStats(userId!, scope),
    enabled: !!userId,
    staleTime: 60_000,
  });
}

/** Fully-completed films + series for a profile owner, filtered/sorted, paginated. */
export function useCompleted(
  userId: Guid | undefined,
  scope: StatsScope,
  page: number,
  contentType: CompletedContentType,
  sortBy: CompletedSort,
  ratingFilter?: number,
  pageSize = 18, // 6-column grid × 3 rows per page
) {
  return useQuery({
    queryKey: ['completed', userId, scope, contentType, sortBy, ratingFilter, page, pageSize],
    queryFn: () => usersService.getUserCompleted(userId!, scope, { page, pageSize, contentType, sortBy, ratingFilter }),
    enabled: !!userId,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
  });
}
