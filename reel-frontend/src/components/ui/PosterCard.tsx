import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { isFuture } from '@/utils/date';
import ProgressBar from './ProgressBar';
import ComingSoonBadge from './ComingSoonBadge';

export interface PosterCardProps {
  title: string;
  posterUrl?: string | null;
  subtitle?: string;
  rating?: number | null;
  /** 0..100 — renders a Continue-Watching progress bar + overlay play glyph */
  progress?: number;
  /** ISO release date; when in the future the card shows a "Coming Soon" badge
   *  instead of the hover play action (unreleased content can't be watched). */
  releaseDate?: string | null;
  width?: number;
  /** Fill the parent (for grids) instead of a fixed pixel width. */
  fullWidth?: boolean;
  badge?: ReactNode;
  onClick?: () => void;
  className?: string;
}

/**
 * The core content tile: real poster art, hover-lift with a red edge glow,
 * gradient scrim, rating chip, optional progress bar. Falls back to a branded
 * placeholder (never a flat color block) when a poster is missing.
 */
export default function PosterCard({
  title,
  posterUrl,
  subtitle,
  rating,
  progress,
  releaseDate,
  width,
  fullWidth,
  badge,
  onClick,
  className,
}: PosterCardProps) {
  const upcoming = isFuture(releaseDate);
  return (
    <motion.button
      whileHover={{ y: -5 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      onClick={onClick}
      style={!fullWidth && width != null ? { width } : undefined}
      className={cn(
        'group text-left focus:outline-none',
        fullWidth ? 'w-full' : 'shrink-0',
        // Shelf default (no explicit width): scale the poster down on small screens
        // instead of the old fixed 172px, which was oversized on mobile.
        !fullWidth && width == null && 'w-36 sm:w-40 lg:w-[172px]',
        className,
      )}
    >
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-noir-200 transition-colors duration-300 group-hover:border-reel-red/50 group-hover:shadow-[0_16px_50px_-16px_rgba(239,35,60,0.5)]">
        <div className="aspect-[2/3] w-full">
          {posterUrl ? (
            <img
              src={posterUrl}
              alt={title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 p-3">
              <span className="font-display text-4xl font-extrabold text-white/10">REEL</span>
              <span className="mt-2 line-clamp-2 text-center text-[11px] text-white/40">{title}</span>
            </div>
          )}
        </div>

        {/* scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/0 to-black/0 opacity-80" />

        {badge && <div className="absolute left-2 top-2">{badge}</div>}

        {typeof rating === 'number' && (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            <span className="text-reel-red">★</span>
            {rating.toFixed(1)}
          </div>
        )}

        {/* Unreleased: a "Coming Soon · {date}" badge replaces the hover play action. */}
        {upcoming ? (
          <div className="absolute bottom-2 left-2">
            <ComingSoonBadge releaseDate={releaseDate!} />
          </div>
        ) : (
          /* hover play glyph */
          <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-300 group-hover:opacity-100">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-reel-red/90 shadow-glow">
              <svg width="18" height="18" viewBox="0 0 24 24" className="translate-x-[1px] fill-white">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </div>
        )}

        {typeof progress === 'number' && (
          <div className="absolute inset-x-0 bottom-0 p-2">
            <ProgressBar value={progress} />
          </div>
        )}
      </div>

      <div className="mt-2 px-0.5">
        <p className="truncate text-sm font-medium text-white/90">{title}</p>
        {subtitle && <p className="truncate text-xs text-white/45">{subtitle}</p>}
      </div>
    </motion.button>
  );
}
