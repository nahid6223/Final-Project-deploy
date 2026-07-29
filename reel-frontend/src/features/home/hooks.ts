import { useQuery } from '@tanstack/react-query';
import { filmsService, seriesService, watchHistoryService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { FilmQuery } from '@/types/api';

export type FilmSort = 'trending' | 'popular' | 'imdb' | 'newest' | 'alphabetical';

const SHELF_SIZE = 18;

/** A film shelf ordered by one of the backend's sortBy tokens. */
export function useFilmShelf(sortBy: FilmSort, pageSize = SHELF_SIZE) {
  const params: FilmQuery = { sortBy, page: 1, pageSize };
  return useQuery({
    queryKey: ['films', params],
    queryFn: () => filmsService.list(params),
    staleTime: 5 * 60_000,
  });
}

/** A series shelf ordered by a sortBy token. */
export function useSeriesShelf(sortBy: FilmSort, pageSize = SHELF_SIZE) {
  const params: FilmQuery = { sortBy, page: 1, pageSize };
  return useQuery({
    queryKey: ['series', params],
    queryFn: () => seriesService.list(params),
    staleTime: 5 * 60_000,
  });
}

/** Continue-watching row — only for signed-in users (needs the JWT userId). */
export function useContinueWatching(take = 12) {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['continue-watching', userId, take],
    queryFn: () => watchHistoryService.continueWatching(userId!, take),
    enabled: !!userId,
    staleTime: 60_000,
  });
}
