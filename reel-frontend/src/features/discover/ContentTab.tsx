import { useState } from 'react';
import { FilterPill } from '@/components/ui';
import PaginationBar from '@/components/common/PaginationBar';
import FeaturedGrid, { type DiscoverItem } from './FeaturedGrid';
import FilterRow from './FilterRow';
import { useCategories, CONTENT_SORTS, type ContentSort } from './hooks';
import type { PagedResult } from '@/types/api';

const PAGE_SIZE = 24;

export interface ContentQuery {
  sortBy: ContentSort;
  categoryId?: string;
  page: number;
  pageSize: number;
}

interface ContentTabProps<T extends { id: string }> {
  useData: (q: ContentQuery) => { data?: PagedResult<T>; isLoading: boolean };
  toItem: (raw: T) => DiscoverItem;
  onSelect: (raw: T) => void;
}

/** Shared Movies/Series tab: genre + sort filters, featured+grid layout, pagination. */
export default function ContentTab<T extends { id: string }>({ useData, toItem, onSelect }: ContentTabProps<T>) {
  const categories = useCategories();
  const [sortBy, setSortBy] = useState<ContentSort>('trending');
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [page, setPage] = useState(1);

  const q = useData({ sortBy, categoryId, page, pageSize: PAGE_SIZE });
  const rawItems = q.data?.items ?? [];
  const items = rawItems.map(toItem);

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <FilterRow label="Sort">
          {CONTENT_SORTS.map((s) => (
            <FilterPill key={s.value} active={sortBy === s.value} onClick={() => reset(() => setSortBy(s.value))}>
              {s.label}
            </FilterPill>
          ))}
        </FilterRow>
        {(categories.data?.length ?? 0) > 0 && (
          <FilterRow label="Genre">
            <FilterPill active={!categoryId} onClick={() => reset(() => setCategoryId(undefined))}>
              All
            </FilterPill>
            {categories.data!.map((c) => (
              <FilterPill key={c.id} active={categoryId === c.id} onClick={() => reset(() => setCategoryId(c.id))}>
                {c.name}
              </FilterPill>
            ))}
          </FilterRow>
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
