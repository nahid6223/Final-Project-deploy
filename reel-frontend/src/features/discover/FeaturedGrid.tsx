import { motion } from 'framer-motion';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';

/** Common shape a Movies/Series item is projected into for the Discover grids. */
export interface DiscoverItem {
  id: string;
  title: string;
  posterUrl?: string | null;
  rating?: number | null;
  year?: string;
  genres?: string[];
  description?: string | null;
}

/**
 * Discover featured section: a compact **bento grid** — one large wide card on top,
 * then a mixed-size grid of smaller cards. Each tile is just image + a red accent
 * dot (top-right) + the title (bottom-left), nothing else. The remaining items fall
 * through to the standard poster grid below. Used by the Movies and Series tabs.
 *
 * Per-tile placement (desktop 6-col grid). If the reference image differs, only this
 * table needs tweaking:
 */
const TILES = [
  'col-span-2 sm:col-span-6 h-56 sm:h-72', // 0 — row 1: big wide top (full width)
  'col-span-2 sm:col-span-2 h-48 sm:h-56', // 1 — row 2: equal third
  'col-span-2 sm:col-span-2 h-48 sm:h-56', // 2 — row 2: equal third
  'col-span-2 sm:col-span-2 h-48 sm:h-56', // 3 — row 2: equal third
  'col-span-1 sm:col-span-2 h-56 sm:h-64', // 4 — row 3: narrow/tall (portrait-ish)
  'col-span-1 sm:col-span-4 h-56 sm:h-64', // 5 — row 3: wide
];
const BENTO_COUNT = TILES.length;

export default function FeaturedGrid({
  items,
  isLoading,
  onSelect,
}: {
  items: DiscoverItem[];
  isLoading: boolean;
  onSelect: (item: DiscoverItem) => void;
}) {
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
          {TILES.map((cls, i) => (
            <Skeleton key={i} className={cn('rounded-2xl', cls)} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <PosterSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="Nothing found" description="Try a different filter or category." />;
  }

  const bento = items.slice(0, BENTO_COUNT);
  const rest = items.slice(BENTO_COUNT);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
        {bento.map((item, i) => (
          <FeaturedTile
            key={item.id}
            item={item}
            index={i}
            className={TILES[i]}
            large={i === 0}
            onSelect={() => onSelect(item)}
          />
        ))}
      </div>

      {rest.length > 0 && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {rest.map((item) => (
            <PosterCard
              key={item.id}
              title={item.title}
              posterUrl={posterUrl(item.posterUrl)}
              rating={item.rating}
              subtitle={item.year}
              fullWidth
              onClick={() => onSelect(item)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** A single bento tile: cover image + red accent dot + title, nothing else. */
function FeaturedTile({
  item,
  index,
  large,
  className,
  onSelect,
}: {
  item: DiscoverItem;
  index: number;
  large?: boolean;
  className?: string;
  onSelect: () => void;
}) {
  const src = posterUrl(item.posterUrl, large ? 'w780' : 'w500');
  return (
    <motion.button
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      onClick={onSelect}
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-white/10 text-left transition-colors hover:border-reel-red/50 hover:shadow-glow-sm',
        className,
      )}
    >
      {/* base fill (also the fallback when the poster is missing/junk) */}
      <div className="absolute inset-0 bg-gradient-to-br from-noir-100 to-noir-300" />
      {src && (
        <img
          src={src}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}

      {/* red accent dot — top-right */}
      <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-reel-red shadow-glow-sm ring-2 ring-black/25" />

      {/* legibility scrim + title bottom-left */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
      <h3
        className={cn(
          'absolute inset-x-0 bottom-0 line-clamp-2 p-4 font-display font-bold tracking-tight text-white',
          large ? 'text-2xl sm:text-3xl' : 'text-sm sm:text-base',
        )}
      >
        {item.title}
      </h3>
    </motion.button>
  );
}
