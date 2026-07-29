import { useCallback, useMemo, useState } from 'react';
import type { PagedResult } from '@/types/api';

export interface PaginationState {
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
  next: () => void;
  prev: () => void;
  /** Apply totals from a fetched PagedResult to compute canGoNext/prev. */
  bind: <T>(result?: PagedResult<T>) => {
    totalPages: number;
    totalCount: number;
    canPrev: boolean;
    canNext: boolean;
  };
}

/**
 * Reusable server-side pagination state for the paged endpoints (Films, Series,
 * Actors, Groups, Reviews). Feed `{ page, pageSize }` into the service query and
 * `bind(result)` for control state. Pairs with TanStack Query `keepPreviousData`.
 */
export function usePagination(initialPage = 1, initialPageSize = 20): PaginationState {
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSizeRaw] = useState(initialPageSize);

  const setPageSize = useCallback((size: number) => {
    setPageSizeRaw(size);
    setPage(1); // reset to first page when page size changes
  }, []);

  const next = useCallback(() => setPage((p) => p + 1), []);
  const prev = useCallback(() => setPage((p) => Math.max(1, p - 1)), []);

  const bind = useCallback(
    <T,>(result?: PagedResult<T>) => {
      const totalPages = result?.totalPages ?? 1;
      const totalCount = result?.totalCount ?? 0;
      return {
        totalPages,
        totalCount,
        canPrev: page > 1,
        canNext: page < totalPages,
      };
    },
    [page],
  );

  return useMemo(
    () => ({ page, pageSize, setPage, setPageSize, next, prev, bind }),
    [page, pageSize, setPageSize, next, prev, bind],
  );
}
