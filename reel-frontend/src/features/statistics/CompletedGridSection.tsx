import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PosterCard, FilterPill } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import PaginationBar from '@/components/common/PaginationBar';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import FilterDropdown, { type DropdownOption } from '@/features/discover/FilterDropdown';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type { CompletedContentType, CompletedSort, Guid, StatsScope } from '@/types/api';
import { useCompleted } from './hooks';

const TABS: { key: CompletedContentType; label: string }[] = [
  { key: 'Film', label: 'Films' },
  { key: 'Series', label: 'Series' },
];

const SORTS: { key: CompletedSort; label: string }[] = [
  { key: 'recent', label: 'Recently added' },
  { key: 'title', label: 'Title' },
  { key: 'imdb', label: 'IMDb rating' },
];

// '' = all; otherwise filter to items rated exactly N by the user.
const RATING_OPTIONS: DropdownOption[] = [
  { value: '', label: 'All ratings' },
  ...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `★ ${i + 1}` })),
];

/** Completed poster grid for a profile owner, split into Films/Series tabs with sort controls. */
export default function CompletedGridSection({ userId, scope }: { userId: Guid | undefined; scope: StatsScope }) {
  const [tab, setTab] = useState<CompletedContentType>('Film');
  const [sort, setSort] = useState<CompletedSort>('recent');
  const [rating, setRating] = useState(''); // '' = all
  const [page, setPage] = useState(1);
  const modal = useContentModal();

  // reset to page 1 whenever the profile, period, tab, sort, or rating filter changes
  useEffect(() => {
    setPage(1);
  }, [userId, scope, tab, sort, rating]);

  const ratingFilter = rating === '' ? undefined : Number(rating);
  const { data, isLoading, isError, isPlaceholderData } = useCompleted(userId, scope, page, tab, sort, ratingFilter);

  const items = data?.items ?? [];

  return (
    <div>
      {/* tabs */}
      <div className="mb-4 inline-flex rounded-full border border-white/10 bg-noir-100/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'relative rounded-full px-5 py-2 text-sm font-medium transition-colors',
              tab === t.key ? 'text-white' : 'text-white/55 hover:text-white/85',
            )}
          >
            {tab === t.key && (
              <motion.span
                layoutId="completed-tab"
                className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10">{t.label}</span>
          </button>
        ))}
      </div>

      {/* sort + rating filter controls */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {SORTS.map((s) => (
          <FilterPill key={s.key} active={sort === s.key} onClick={() => setSort(s.key)}>
            {s.label}
          </FilterPill>
        ))}
        <FilterDropdown ariaLabel="Filter by your rating" value={rating} options={RATING_OPTIONS} onChange={setRating} />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <PosterSkeleton key={i} />
          ))}
        </div>
      ) : isError ? (
        <EmptyState title="Couldn't load your completed titles" description="Please try again in a moment." />
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === 'Film' ? 'No completed films' : 'No completed series'}
          description={
            rating !== ''
              ? `No ${tab === 'Film' ? 'films' : 'series'} rated ★ ${rating}.`
              : scope === 'year'
                ? `${tab === 'Film' ? 'Films' : 'Series'} you finish this year will appear here.`
                : `${tab === 'Film' ? 'Films' : 'Series'} you finish will appear here.`
          }
        />
      ) : (
        <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {items.map((item) => (
              <PosterCard
                key={`${item.contentType}-${item.contentId}`}
                title={item.title}
                posterUrl={posterUrl(item.posterUrl)}
                rating={item.imdbRating}
                subtitle={item.userRating != null ? `★ ${item.userRating}` : undefined}
                fullWidth
                onClick={() =>
                  item.contentType === 'Film'
                    ? modal.openFilmById(item.contentId)
                    : modal.openSeriesById(item.contentId)
                }
              />
            ))}
          </div>

          <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-6" />
        </div>
      )}
    </div>
  );
}
