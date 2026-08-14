import { motion } from 'framer-motion';
import ContentShelf from '@/components/common/ContentShelf';
import { useContentModal } from '@/components/content/ContentModalContext';
import { posterUrl } from '@/utils/tmdb';
import { formatShortDate } from '@/utils/date';
import type { UpcomingContentDto } from '@/types/api';
import { useUpcoming } from './hooks';

/** Small film icon shown next to the shelf title. */
const FilmIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-reel-red" aria-hidden>
    <path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 4h2V6H4v2Zm14 0h2V6h-2v2ZM4 12h2v-2H4v2Zm14 0h2v-2h-2v2ZM4 16h2v-2H4v2Zm14 0h2v-2h-2v2Zm-8-1.5 5-2.5-5-2.5v5Z" />
  </svg>
);

/** "Series" chip, matching the mixed-shelf badge used elsewhere on Home. */
const SeriesBadge = () => (
  <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/90 ring-1 ring-white/15 backdrop-blur">
    Series
  </span>
);

/** A single circular "coming soon" card: portrait poster cropped into a crimson-ringed
 *  circle, an overlapping release-date pill, and a title beneath. */
function ComingSoonCard({ item, onClick }: { item: UpcomingContentDto; onClick: () => void }) {
  const poster = posterUrl(item.posterUrl);
  const isSeries = item.contentType === 'Series';

  return (
    <motion.button
      whileHover={{ y: -5 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      onClick={onClick}
      className="group w-32 shrink-0 text-left focus:outline-none sm:w-36"
    >
      <div className="relative aspect-square w-full rounded-full bg-reel-red p-[3px] shadow-[0_10px_30px_-12px_rgba(239,35,60,0.7)] transition-shadow duration-300 group-hover:shadow-[0_16px_44px_-14px_rgba(239,35,60,0.85)]">
        <div className="h-full w-full overflow-hidden rounded-full bg-noir-200">
          {poster ? (
            <img
              src={poster}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 p-3">
              <span className="font-display text-2xl font-extrabold text-white/10">REEL</span>
            </div>
          )}
        </div>

        {isSeries && (
          <div className="absolute left-1/2 top-1.5 -translate-x-1/2">
            <SeriesBadge />
          </div>
        )}

        {/* release-date pill overlapping the bottom of the circle */}
        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-reel-red px-2.5 py-0.5 text-[11px] font-bold text-white shadow-md">
          {formatShortDate(item.releaseDate)}
        </span>
      </div>

      <p className="mx-auto mt-4 line-clamp-2 max-w-[8.5rem] text-center text-sm font-medium text-white/90">
        {item.title}
      </p>
    </motion.button>
  );
}

/** Round skeleton shown while the upcoming list loads. */
const CircleSkeleton = () => (
  <div className="w-32 shrink-0 sm:w-36">
    <div className="aspect-square w-full animate-pulse rounded-full bg-white/5" />
    <div className="mx-auto mt-4 h-3 w-20 animate-pulse rounded bg-white/5" />
  </div>
);

/** "Coming Soon": a circular-card row of upcoming films + series. Hides itself
 *  entirely when there's nothing upcoming (or on error). */
export default function ComingSoonShelf() {
  const { data, isLoading, isError } = useUpcoming();
  const modal = useContentModal();

  if (isLoading) {
    return (
      <ContentShelf title="Coming Soon" icon={<FilmIcon />}>
        {Array.from({ length: 8 }).map((_, i) => (
          <CircleSkeleton key={i} />
        ))}
      </ContentShelf>
    );
  }

  const items = data ?? [];
  if (isError || items.length === 0) return null;

  return (
    <ContentShelf title="Coming Soon" icon={<FilmIcon />}>
      {items.map((item) => (
        <ComingSoonCard
          key={`${item.contentType}-${item.id}`}
          item={item}
          onClick={() =>
            item.contentType === 'Series' ? modal.openSeriesById(item.id) : modal.openFilmById(item.id)
          }
        />
      ))}
    </ContentShelf>
  );
}
