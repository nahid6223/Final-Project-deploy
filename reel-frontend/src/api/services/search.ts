import api from '../axiosConfig';
import type { PagedResult } from '@/types/api';

/** The category discriminator used by the per-type paginated search endpoint. */
export type SearchType = 'Film' | 'Series' | 'Actor' | 'User' | 'Group';

export const searchService = {
  // Per-category paginated search — the caller specifies the item type T for `type`.
  // Drives the navbar search overlay (there is no separate search page).
  byType: <T>(query: string, type: SearchType, page = 1, pageSize = 20) =>
    api
      .get<PagedResult<T>>('/Search', { params: { query, type, page, pageSize } })
      .then((r) => r.data),
};
