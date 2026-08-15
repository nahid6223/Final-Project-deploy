import { useQuery } from '@tanstack/react-query';
import { filmsService } from '@/api/services';
import type { Guid } from '@/types/api';

/**
 * A single film by id (poster/backdrop/title). Disabled until an id is provided.
 * Shares the `['film', id]` cache key with the content detail modal so opening a
 * film the widgets already fetched is instant.
 */
export function useFilm(id?: Guid | null) {
  return useQuery({
    queryKey: ['film', id],
    queryFn: () => filmsService.get(id!),
    enabled: !!id,
    staleTime: 5 * 60_000,
  });
}
