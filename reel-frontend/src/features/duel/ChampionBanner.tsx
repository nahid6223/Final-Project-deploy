import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useContentModal } from '@/components/content/ContentModalContext';
import { useFilm } from '@/hooks/useFilm';
import { posterUrl } from '@/utils/tmdb';
import { paths } from '@/routes/paths';
import { useLatestChampion } from './hooks';

/** Laurel-trophy glyph shared by both champion surfaces. */
const TrophyIcon = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
    <path d="M8 21h8M12 17.5V21M6 4h12v4.5a6 6 0 0 1-12 0V4Z" />
    <path d="M18 5h2.5v1.5a3 3 0 0 1-3 3M6 5H3.5v1.5a3 3 0 0 0 3 3" />
  </svg>
);

const ArrowIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

/**
 * The reigning Duel/Tournament champion — the most recently *completed*
 * tournament's winning film. Renders nothing while loading or when no tournament
 * has ever finished, so it never shows a broken shell.
 *
 * - `variant="banner"` (Duel page): large backdrop hero; clicking opens the film.
 * - `variant="teaser"` (Home): compact card; clicking routes to the Duel page.
 */
export default function ChampionBanner({ variant = 'banner' }: { variant?: 'banner' | 'teaser' }) {
  const { champion, isLoading } = useLatestChampion();
  const film = useFilm(champion?.winnerFilmId);
  const navigate = useNavigate();
  const modal = useContentModal();

  // Graceful empty state — no completed tournament yet ⇒ render nothing.
  if (isLoading || !champion?.winnerFilmId) return null;

  const title = champion.winnerFilmTitle ?? film.data?.title ?? 'Champion';
  const poster = posterUrl(film.data?.posterUrl);
  const backdrop = posterUrl(film.data?.backdropUrl, 'w780');

  // ── Home teaser: compact, routes into the Duels ──────────────────────────────
  if (variant === 'teaser') {
    return (
      <motion.button
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        onClick={() => navigate(paths.duel)}
        className="group flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-reel-red/40 bg-gradient-to-r from-ember-900/50 to-noir-100 p-4 text-left shadow-glow-sm transition-shadow duration-300 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-reel-red/60"
      >
        <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-noir-300">
          {poster ? (
            <img src={poster} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-reel-red/60"><TrophyIcon className="h-6 w-6" /></div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-1 flex items-center gap-1.5"><TrophyIcon className="h-3.5 w-3.5" /> This month’s Duel champion</p>
          <p className="truncate font-display text-xl font-extrabold text-white">{title}</p>
          <p className="mt-1 truncate text-sm text-white/50">Winner of {champion.name}</p>
        </div>
        <span className="hidden shrink-0 items-center gap-1.5 pr-1 text-sm font-medium text-reel-red transition-transform duration-300 group-hover:translate-x-0.5 sm:flex">
          Enter the Duels <ArrowIcon />
        </span>
      </motion.button>
    );
  }

  // ── Duel-page banner: large backdrop hero, home turf ─────────────────────────
  return (
    <motion.button
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      onClick={() => modal.openFilmById(champion.winnerFilmId!)}
      className="group relative mb-14 flex w-full items-center gap-5 overflow-hidden rounded-3xl border border-reel-red/40 bg-noir-100 p-5 text-left shadow-glow-sm transition-shadow duration-300 hover:shadow-glow focus:outline-none focus-visible:ring-2 focus-visible:ring-reel-red/60 sm:gap-7 sm:p-7"
    >
      {/* backdrop wash */}
      {backdrop && (
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25 transition-opacity duration-500 group-hover:opacity-30"
          style={{ backgroundImage: `url(${backdrop})` }}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-noir-0 via-noir-100/85 to-transparent" />

      {/* poster */}
      <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-noir-300 shadow-lg sm:h-44 sm:w-28">
        {poster ? (
          <img src={poster} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-reel-red/60"><TrophyIcon className="h-10 w-10" /></div>
        )}
      </div>

      {/* copy */}
      <div className="relative min-w-0 flex-1">
        <p className="eyebrow mb-2 flex items-center gap-2">
          <TrophyIcon className="h-4 w-4" /> Reigning Champion
        </p>
        <h2 className="truncate font-display text-3xl font-extrabold tracking-tightest text-white sm:text-4xl md:text-5xl">
          {title}
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/50">
          <span>Winner of {champion.name}</span>
          <span className="text-white/20">•</span>
          <span>{champion.totalFilms} films battled</span>
        </p>
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-reel-red transition-transform duration-300 group-hover:translate-x-0.5">
          View the champion <ArrowIcon />
        </span>
      </div>
    </motion.button>
  );
}
