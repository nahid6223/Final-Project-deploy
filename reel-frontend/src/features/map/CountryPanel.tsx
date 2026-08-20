import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PosterCard, FilterPill } from '@/components/ui';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import { posterUrl } from '@/utils/tmdb';
import { canonName } from './worldGeo';
import { type CatalogItem, catalogItemStatus } from './hooks';
import type { SelectedCountry } from './GlobeView';
import type { GetFilmDto } from '@/types/api';

type Filter = 'all' | 'watched' | 'inprogress' | 'unwatched';

// Bucketing (fully watched / in progress / unwatched) is shared with the globe tooltip
// via catalogItemStatus() in ./hooks, so the tabs and tooltip can never disagree.
const statusOf = catalogItemStatus;

/** Slide-in panel showing a country's catalog with a watched/unwatched filter. */
export default function CountryPanel({
  country,
  byCountry,
  filmsById,
  isLoading,
  onClose,
}: {
  country: SelectedCountry | null;
  byCountry: Map<string, CatalogItem[]>;
  filmsById: Map<string, GetFilmDto>;
  isLoading: boolean;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const modal = useContentModal();

  // Both films and series open the shared content modal. Films use the already-
  // loaded DTO when present; series (id only here) resolve by id in the modal.
  const openItem = (item: CatalogItem) => {
    if (item.type === 'Series') return modal.openSeriesById(item.id);
    const film = filmsById.get(item.id);
    if (film) modal.openFilm(film);
    else modal.openFilmById(item.id);
  };

  const items: CatalogItem[] = useMemo(
    () => (country ? byCountry.get(canonName(country.name)) ?? [] : []),
    [country, byCountry],
  );
  const watchedCount = items.filter((i) => statusOf(i) === 'watched').length;
  const inProgressCount = items.filter((i) => statusOf(i) === 'inprogress').length;
  const pct = items.length ? Math.round((watchedCount / items.length) * 100) : 0;
  const shown = items.filter((i) => (filter === 'all' ? true : statusOf(i) === filter));

  return (
    <>
      <AnimatePresence>
      {country && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="absolute inset-0 z-20 bg-black/40 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="glass absolute right-0 top-0 z-30 flex h-full w-full max-w-md flex-col border-l border-white/10"
          >
            {/* header */}
            <div className="border-b border-white/10 p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="eyebrow mb-2">Country</p>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <h2 className="font-display text-2xl font-extrabold leading-none tracking-tightest text-white">{country.name}</h2>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        country.isUnlocked
                          ? 'bg-reel-red/15 text-reel-red-soft ring-1 ring-reel-red/40'
                          : 'bg-white/5 text-white/45 ring-1 ring-white/10'
                      }`}
                    >
                      {country.isUnlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </button>
              </div>

              {/* watched progress */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/55">
                    {items.length} title{items.length === 1 ? '' : 's'} · {watchedCount} watched
                    {inProgressCount > 0 ? ` · ${inProgressCount} in progress` : ''}
                  </span>
                  {items.length > 0 && <span className="font-semibold text-white/70">{pct}%</span>}
                </div>
                {items.length > 0 && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6, ease: 'easeOut' }}
                      className="h-full rounded-full bg-reel-red shadow-glow-sm"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* filter — "In Progress" only appears when the country has partially-watched
                series, so it's never an empty dead tab. */}
            <div className="flex flex-wrap gap-2 border-b border-white/10 px-6 py-4">
              {(['all', 'watched', 'inprogress', 'unwatched'] as Filter[])
                .filter((f) => f !== 'inprogress' || inProgressCount > 0)
                .map((f) => (
                  <FilterPill key={f} active={filter === f} onClick={() => setFilter(f)}>
                    {f === 'all'
                      ? 'All'
                      : f === 'watched'
                        ? 'Watched'
                        : f === 'inprogress'
                          ? `In Progress${inProgressCount ? ` (${inProgressCount})` : ''}`
                          : 'Unwatched'}
                  </FilterPill>
                ))}
            </div>

            {/* catalog */}
            <div className="flex-1 overflow-y-auto p-6">
              {isLoading ? (
                <p className="text-center text-sm text-white/40">Loading catalog…</p>
              ) : shown.length === 0 ? (
                <EmptyState
                  title={items.length === 0 ? 'No titles yet' : 'Nothing here'}
                  description={
                    items.length === 0
                      ? 'This country has no films or series in the catalog.'
                      : filter === 'watched'
                        ? 'You haven’t watched anything from here yet.'
                        : filter === 'inprogress'
                          ? 'No series in progress from here.'
                          : 'You’ve watched everything from here.'
                  }
                />
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {shown.map((item) => {
                    const status = statusOf(item);
                    const done = item.completedEpisodes ?? 0;
                    const total = item.totalEpisodes ?? 0;
                    const progressPct =
                      status === 'inprogress' && total > 0 ? Math.round((done / total) * 100) : undefined;
                    return (
                      <PosterCard
                        key={item.id}
                        title={item.title}
                        posterUrl={posterUrl(item.posterUrl)}
                        rating={item.rating}
                        subtitle={
                          status === 'inprogress' ? `${item.type} · ${done}/${total} · ${progressPct}%` : item.type
                        }
                        fullWidth
                        progress={progressPct}
                        onClick={() => openItem(item)}
                        badge={
                          status === 'watched' ? (
                            <span className="flex items-center gap-1 rounded-full bg-reel-red/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-glow-sm">
                              <svg width="10" height="10" viewBox="0 0 24 24" className="fill-white">
                                <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                              </svg>
                              Watched
                            </span>
                          ) : status === 'inprogress' ? (
                            <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-semibold text-black shadow-glow-sm">
                              {done}/{total}
                            </span>
                          ) : undefined
                        }
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </motion.aside>
        </>
      )}
      </AnimatePresence>
    </>
  );
}
