import { motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { ComingSoonBadge } from '@/components/ui';
import { posterUrl } from '@/utils/tmdb';
import { isFuture } from '@/utils/date';
import { cn } from '@/utils/cn';

/** Common shape a Movies/Series item is projected into for the Discover grids. */
export interface DiscoverItem {
  id: string;
  title: string;
  posterUrl?: string | null;
  /** Landscape image for the backdrop cards; falls back to posterUrl when absent (e.g. series). */
  backdropUrl?: string | null;
  rating?: number | null;
  year?: string;
  /** ISO release date; when in the future the card shows a "Coming Soon" badge. */
  releaseDate?: string | null;
  genres?: string[];
  description?: string | null;
}

/**
 * Discover featured section: a 6-column grid with a small consistent gap (so a backdrop
 * tile = 1 unit = col-span-2, a poster tile = 0.5 unit = col-span-1). Backdrops use
 * `aspect-[3/2]` and posters `aspect-[3/4]` — a middle-ground row height that keeps tiles
 * (near-)uniform WITHOUT over-cropping the 16:9 backdrops (a taller row, e.g. 4/3, zooms
 * the backdrop too hard; this only crops ~16% of its width). Row sequence:
 *   A: 1 · 1 · 1              (three backdrops) — ONCE, at the very start
 *   then B, C, B, C, … forever:
 *   B: 1 · 0.5 · 0.5 · 1      (backdrop, poster, poster, backdrop)
 *   C: 0.5 · 0.5 · 1 · 0.5 · 0.5 (poster, poster, backdrop, poster, poster)
 * Each row's spans sum to 6, so the grid auto-flows into exactly these rows. The final
 * partial row just renders however many tiles are left.
 */
const ROW_A = ['B', 'B', 'B'] as const;
const ROW_B = ['B', 'P', 'P', 'B'] as const;
const ROW_C = ['P', 'P', 'B', 'P', 'P'] as const;
/** After the single opening A row, B and C alternate indefinitely (9 tiles per B+C). */
const BC = [...ROW_B, ...ROW_C];

/** Tile type for film index `i`: the first row is A (all backdrops), then B/C forever. */
function tileType(i: number): 'B' | 'P' {
  if (i < ROW_A.length) return 'B';
  return BC[(i - ROW_A.length) % BC.length];
}

export default function FeaturedGrid({
  items,
  isLoading,
  onSelect,
}: {
  items: DiscoverItem[];
  isLoading: boolean;
  onSelect: (item: DiscoverItem) => void;
}) {
  if (isLoading) return <FeaturedSkeleton />;

  if (items.length === 0) {
    return <EmptyState title="Nothing found" description="Try a different filter or category." />;
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
      {items.map((item, i) => {
        const backdrop = tileType(i) === 'B';
        return (
          <Card
            key={item.id}
            item={item}
            variant={backdrop ? 'landscape' : 'portrait'}
            className={backdrop ? 'col-span-2' : 'col-span-1'}
            onSelect={() => onSelect(item)}
          />
        );
      })}
    </div>
  );
}

/** A single card: movie image + title (bottom-left). */
function Card({
  item,
  variant,
  className,
  onSelect,
}: {
  item: DiscoverItem;
  variant: 'landscape' | 'portrait';
  className?: string;
  onSelect: () => void;
}) {
  const landscape = variant === 'landscape';
  // landscape cards prefer the backdrop; portrait cards prefer the poster (both fall back)
  const src = landscape
    ? posterUrl(item.backdropUrl ?? item.posterUrl, 'w780')
    : posterUrl(item.posterUrl ?? item.backdropUrl, 'w500');
  return (
    <motion.button
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      onClick={onSelect}
      className={cn(
        'group relative block w-full overflow-hidden rounded-2xl border border-white/10 text-left transition-colors hover:border-reel-red/50 hover:shadow-glow-sm',
        landscape ? 'aspect-[3/2]' : 'aspect-[3/4]',
        className,
      )}
    >
      {/* base fill (also the fallback when the image is missing/junk) */}
      <div className="absolute inset-0 bg-gradient-to-br from-noir-100 to-noir-300" />
      {src && (
        <img
          src={src}
          alt=""
          aria-hidden
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}

      {/* legibility scrim + title bottom-left */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

      {isFuture(item.releaseDate) && (
        <div className="absolute left-2 top-2">
          <ComingSoonBadge releaseDate={item.releaseDate!} />
        </div>
      )}
      <h3
        className={cn(
          'absolute inset-x-0 bottom-0 line-clamp-2 p-3 font-display font-bold tracking-tight text-white',
          landscape ? 'text-base sm:text-lg' : 'text-sm',
        )}
      >
        {item.title}
      </h3>
    </motion.button>
  );
}

/** Loading placeholder: the opening A row plus a B and a C row. */
function FeaturedSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
      {[...ROW_A, ...BC].map((t, i) => (
        <Skeleton
          key={i}
          className={cn('rounded-2xl', t === 'B' ? 'col-span-2 aspect-[3/2]' : 'col-span-1 aspect-[3/4]')}
        />
      ))}
    </div>
  );
}
