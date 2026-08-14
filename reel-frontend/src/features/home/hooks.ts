import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { filmsService, homeService, seriesService, watchHistoryService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { FilmQuery, GetFilmDto, GetSeriesDto } from '@/types/api';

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

/** A card that can be a film or a series, for the mixed Home shelves. */
export interface MixedShelfItem {
  id: string;
  kind: 'film' | 'series';
  title: string;
  posterUrl?: string | null;
  rating?: number | null;
  releaseDate: string;
  subtitle?: string;
  film?: GetFilmDto;
  series?: GetSeriesDto;
}

/**
 * A shelf that MIXES films and series into one row (standard streaming UX).
 * imdb / newest / alphabetical are re-sorted across both by their shared field;
 * trending / popular are opaque backend orderings, so we interleave the two
 * already-ranked lists round-robin to blend them fairly.
 */
export function useMixedShelf(sortBy: FilmSort, pageSize = SHELF_SIZE) {
  const films = useFilmShelf(sortBy, pageSize);
  const series = useSeriesShelf(sortBy, pageSize);

  const items = useMemo(() => {
    const f: MixedShelfItem[] = (films.data?.items ?? []).map((x) => ({
      id: x.id, kind: 'film', title: x.title, posterUrl: x.posterUrl,
      rating: x.imdbRating ?? x.reelRating, releaseDate: x.releaseDate, film: x,
    }));
    const s: MixedShelfItem[] = (series.data?.items ?? []).map((x) => ({
      id: x.id, kind: 'series', title: x.title, posterUrl: x.posterUrl,
      rating: x.imdbRating ?? x.reelRating, releaseDate: x.releaseDate,
      subtitle: `${x.seasonsCount} season${x.seasonsCount === 1 ? '' : 's'}`, series: x,
    }));

    if (sortBy === 'imdb') return [...f, ...s].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    if (sortBy === 'newest') return [...f, ...s].sort((a, b) => +new Date(b.releaseDate) - +new Date(a.releaseDate));
    if (sortBy === 'alphabetical') return [...f, ...s].sort((a, b) => a.title.localeCompare(b.title));
    // trending / popular — interleave the two backend-ranked lists
    const out: MixedShelfItem[] = [];
    for (let i = 0; i < Math.max(f.length, s.length); i++) {
      if (f[i]) out.push(f[i]);
      if (s[i]) out.push(s[i]);
    }
    return out;
  }, [films.data, series.data, sortBy]);

  return {
    data: { items },
    isLoading: films.isLoading || series.isLoading,
    isError: films.isError && series.isError,
  };
}

/** Coming-soon row — upcoming films + series (future ReleaseDate), date-sorted, top 10. */
export function useUpcoming() {
  return useQuery({
    queryKey: ['home', 'upcoming'],
    queryFn: () => homeService.upcoming(),
    staleTime: 10 * 60_000,
  });
}

/** Continue-watching row — position-based (PositionSeconds>0, not completed), JWT userId. */
export function useContinueWatching(take = 12) {
  const userId = useCurrentUserId();
  return useQuery({
    queryKey: ['continue-watching', userId, take],
    queryFn: () => watchHistoryService.continueWatchingMe(take),
    enabled: !!userId,
    staleTime: 60_000,
  });
}
