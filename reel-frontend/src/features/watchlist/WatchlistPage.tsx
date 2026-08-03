import { useState } from 'react';
import { motion } from 'framer-motion';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import { useFilmWatchlist, useSeriesWatchlist } from '@/components/content/hooks';
import { useMyLists } from '@/features/lists/hooks';
import MyListsSection from '@/features/lists/MyListsSection';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';

type Tab = 'films' | 'series' | 'lists';

const TABS: { key: Tab; label: string }[] = [
  { key: 'films', label: 'Films' },
  { key: 'series', label: 'Series' },
  { key: 'lists', label: 'My Lists' },
];

/** Poster grid of the signed-in user's watchlist. Removing stays in the shared
 *  modal's "Add to Watchlist" toggle — no per-card delete here. */
export default function WatchlistPage() {
  const [tab, setTab] = useState<Tab>('films');
  const modal = useContentModal();

  const films = useFilmWatchlist();
  const series = useSeriesWatchlist();
  const lists = useMyLists();

  const active = tab === 'series' ? series : films;
  const count = tab === 'films' ? films.data?.length : series.data?.length;

  const tabCount = (key: Tab) =>
    key === 'films' ? films.data?.length : key === 'series' ? series.data?.length : lists.data?.length;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pt-8"
      >
        <p className="eyebrow mb-3">Your Library</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Watchlist</h1>
        <p className="mt-3 max-w-md text-white/50">Films and series you’ve saved to watch later.</p>
      </motion.div>

      {/* tabs */}
      <div className="mb-6 mt-8 inline-flex rounded-full border border-white/10 bg-noir-100/60 p-1">
        {TABS.map((t) => {
          const n = tabCount(t.key);
          return (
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
                  layoutId="watchlist-tab"
                  className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10">
                {t.label}
                {typeof n === 'number' && n > 0 && <span className="ml-1.5 text-white/40">{n}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'lists' ? (
        <MyListsSection showTitle={false} />
      ) : active.isLoading ? (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <PosterSkeleton key={i} />
          ))}
        </div>
      ) : active.isError ? (
        <EmptyState title="Couldn't load your watchlist" description="Please try again in a moment." />
      ) : !count ? (
        <EmptyState
          title={tab === 'films' ? 'No films saved yet' : 'No series saved yet'}
          description={`Open any ${tab === 'films' ? 'film' : 'series'} and tap “Add to Watchlist” to save it here.`}
        />
      ) : (
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6"
        >
          {tab === 'films'
            ? films.data!.map((f) => (
                <PosterCard
                  key={f.filmId}
                  title={f.title}
                  posterUrl={posterUrl(f.posterUrl)}
                  rating={f.imdbRating}
                  fullWidth
                  onClick={() => modal.openFilmById(f.filmId)}
                />
              ))
            : series.data!.map((s) => (
                <PosterCard
                  key={s.seriesId}
                  title={s.title}
                  posterUrl={posterUrl(s.posterUrl)}
                  rating={s.imdbRating}
                  fullWidth
                  onClick={() => modal.openSeriesById(s.seriesId)}
                />
              ))}
        </motion.div>
      )}
    </div>
  );
}
