import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { searchService, type SearchType } from '@/api/services/search';
import type { PagedResult } from '@/types/api';

/** Debounce a fast-changing value (e.g. a search box) by `delay` ms. */
export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/**
 * Paginated results for one category, accumulated across pages for an in-overlay
 * "Load more". A new category or query starts a fresh page-1 query. Enabled once
 * the (trimmed) query has at least one character.
 */
export function useCategorySearchInfinite<T>(type: SearchType, query: string, pageSize = 20) {
  const trimmed = query.trim();
  return useInfiniteQuery({
    queryKey: ['search', type, trimmed, pageSize],
    queryFn: ({ pageParam }) => searchService.byType<T>(trimmed, type, pageParam, pageSize),
    initialPageParam: 1,
    getNextPageParam: (last: PagedResult<T>) => (last.page < last.totalPages ? last.page + 1 : undefined),
    enabled: trimmed.length >= 1,
    staleTime: 30_000,
  });
}
