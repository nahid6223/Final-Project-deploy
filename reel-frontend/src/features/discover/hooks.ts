import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { filmsService, seriesService, actorsService, categoriesService } from '@/api/services';
import type { FilmQuery, ActorQuery } from '@/types/api';

export type ContentSort = 'trending' | 'popular' | 'imdb' | 'newest' | 'alphabetical';

export const CONTENT_SORTS: { label: string; value: ContentSort }[] = [
  { label: 'Trending', value: 'trending' },
  { label: 'Popular', value: 'popular' },
  { label: 'Top Rated', value: 'imdb' },
  { label: 'Newest', value: 'newest' },
  { label: 'A–Z', value: 'alphabetical' },
];

export function useCategories() {
  return useQuery({ queryKey: ['categories'], queryFn: categoriesService.list, staleTime: 30 * 60_000 });
}

export function useFilmsPage(query: FilmQuery) {
  return useQuery({
    queryKey: ['films', query],
    queryFn: () => filmsService.list(query),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useSeriesPage(query: FilmQuery) {
  return useQuery({
    queryKey: ['series', query],
    queryFn: () => seriesService.list(query),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function useActorsPage(query: ActorQuery) {
  return useQuery({
    queryKey: ['actors', query],
    queryFn: () => actorsService.list(query),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
