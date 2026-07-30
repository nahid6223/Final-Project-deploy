import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { filmsService, seriesService, actorsService, categoriesService, countriesService } from '@/api/services';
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

export function useCountries() {
  return useQuery({ queryKey: ['countries'], queryFn: countriesService.list, staleTime: 30 * 60_000 });
}

export const RATING_FILTERS: { label: string; value: number }[] = [
  { label: '9+', value: 9 },
  { label: '8+', value: 8 },
  { label: '7+', value: 7 },
  { label: '6+', value: 6 },
];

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
