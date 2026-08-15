import { motion } from 'framer-motion';
import { useContentModal } from '@/components/content/ContentModalContext';
import { useCurrentWeekly } from '@/features/duel/hooks';
import { useFilm } from '@/hooks/useFilm';
import { posterUrl } from '@/utils/tmdb';

/** Small crown/star glyph for the winner label. */
const StarIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
    <path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.9l-5.8 3.05 1.1-6.46-4.69-4.58 6.49-.94L12 2.5Z" />
  </svg>
);

const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/**
 * Home banner for the Weekly Movie Vote winner — same source of truth as the Duel
 * page's "Movie of the Week" (GET /WeeklyMovieVotes/results/current). Renders
 * nothing until a winner exists for the current week, so it never shows an empty
 * shell. Clicking opens the winning film's detail modal.
 */
export default function WeeklyWinnerWidget() {
  const current = useCurrentWeekly();
  const winner = current.data;
  const film = useFilm(winner?.winnerFilmId);
  const modal = useContentModal();

  // Graceful empty state — no completed weekly vote yet ⇒ render nothing.
  if (current.isLoading || !winner) return null;

  const poster = posterUrl(film.data?.posterUrl);

  return (
    <motion.button
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      onClick={() => modal.openFilmById(winner.winnerFilmId)}
      className="group flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-reel-red/40 bg-gradient-to-r from-ember-900/50 to-noir-100 p-4 text-left shadow-glow-sm transition-shadow duration-300 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-reel-red/60"
    >
      <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-noir-300">
        {poster ? (
          <img src={poster} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-reel-red/60"><StarIcon className="h-6 w-6" /></div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="eyebrow mb-1 flex items-center gap-1.5"><StarIcon className="h-3.5 w-3.5" /> This week’s winner</p>
        <p className="truncate font-display text-xl font-extrabold text-white">{winner.winnerFilmTitle}</p>
        <p className="mt-1 truncate text-sm text-white/50">
          Movie of the Week · {winner.totalVotes} vote{winner.totalVotes === 1 ? '' : 's'}
        </p>
      </div>
      <span className="hidden shrink-0 items-center gap-1.5 pr-1 text-sm font-medium text-reel-red transition-transform duration-300 group-hover:translate-x-0.5 sm:flex">
        View film <ArrowIcon />
      </span>
    </motion.button>
  );
}
