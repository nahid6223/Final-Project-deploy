import { useState } from 'react';
import PaginationBar from '@/components/common/PaginationBar';
import FeaturedGrid, { type DiscoverItem } from './FeaturedGrid';
import FilterDropdown, { type DropdownOption } from './FilterDropdown';
import { useCategories, useCountries, CONTENT_SORTS, RATING_FILTERS, type ContentSort } from './hooks';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import type { PagedResult } from '@/types/api';

// 25 per page = the featured section's capacity: plain-3 + one 12-film masonry cycle +
// plain-3 + up to 7 overflow posters. Page 2 continues cleanly (no films skipped).
const PAGE_SIZE = 25;

export interface ContentQuery {
  sortBy: ContentSort;
  categoryId?: string;
  countryId?: string;
  minRating?: number;
  page: number;
  pageSize: number;
}

interface ContentTabProps<T extends { id: string }> {
  useData: (q: ContentQuery) => { data?: PagedResult<T>; isLoading: boolean };
  toItem: (raw: T) => DiscoverItem;
  onSelect: (raw: T) => void;
}

const SORT_OPTIONS: DropdownOption[] = CONTENT_SORTS.map((s) => ({ value: s.value, label: s.label }));
const RATING_OPTIONS: DropdownOption[] = [
  { value: '', label: 'Any rating' },
  ...RATING_FILTERS.map((r) => ({ value: String(r.value), label: r.label })),
];
const WATCH_STATUS_OPTIONS: DropdownOption[] = [
  { value: '', label: 'All' },
  { value: 'unwatched', label: 'Unwatched only' },
];

/** Shared Movies/Series tab: genre + sort + country + rating filters (all compose
 *  with AND logic), featured+grid layout, pagination. */
export default function ContentTab<T extends { id: string }>({ useData, toItem, onSelect }: ContentTabProps<T>) {
  const categories = useCategories();
  const countries = useCountries();
  const userId = useCurrentUserId();
  const [sortBy, setSortBy] = useState<ContentSort>('trending');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [countryId, setCountryId] = useState<string | undefined>();
  const [minRating, setMinRating] = useState<number | undefined>();
  const [hideWatched, setHideWatched] = useState(false);
  const [page, setPage] = useState(1);

  // Only send the per-user watched filter when it's actually on AND we know who the user is;
  // otherwise the query object stays byte-identical to the default (shared cache key, no userId leak).
  const q = useData({
    sortBy,
    categoryId,
    countryId,
    minRating,
    page,
    pageSize: PAGE_SIZE,
    ...(hideWatched && userId ? { hideWatched: true, userId } : {}),
  });
  const rawItems = q.data?.items ?? [];
  const items = rawItems.map(toItem);

  // any filter change resets to the first page
  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  const genreOptions: DropdownOption[] = [
    { value: '', label: 'All genres' },
    ...(categories.data ?? []).map((c) => ({ value: c.id, label: c.name })),
  ];
  const countryOptions: DropdownOption[] = [
    { value: '', label: 'All countries' },
    ...(countries.data ?? []).map((c) => ({ value: c.id, label: c.name })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <FilterDropdown
          ariaLabel="Genre"
          value={categoryId ?? ''}
          options={genreOptions}
          onChange={(v) => reset(() => setCategoryId(v || undefined))}
        />
        <FilterDropdown
          ariaLabel="Country"
          value={countryId ?? ''}
          options={countryOptions}
          onChange={(v) => reset(() => setCountryId(v || undefined))}
        />
        <FilterDropdown
          ariaLabel="Minimum rating"
          value={minRating != null ? String(minRating) : ''}
          options={RATING_OPTIONS}
          onChange={(v) => reset(() => setMinRating(v ? Number(v) : undefined))}
        />
        <FilterDropdown
          ariaLabel="Sort"
          neutral
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={(v) => reset(() => setSortBy(v as ContentSort))}
        />
        {/* Per-user "Unwatched only" filter — only meaningful when signed in. */}
        {userId && (
          <FilterDropdown
            ariaLabel="Watch status"
            value={hideWatched ? 'unwatched' : ''}
            options={WATCH_STATUS_OPTIONS}
            onChange={(v) => reset(() => setHideWatched(v === 'unwatched'))}
          />
        )}
      </div>

      <FeaturedGrid
        items={items}
        isLoading={q.isLoading}
        onSelect={(it) => {
          const raw = rawItems.find((r) => r.id === it.id);
          if (raw) onSelect(raw);
        }}
      />

      <PaginationBar page={page} totalPages={q.data?.totalPages ?? 1} onPage={setPage} />
    </div>
  );
}
