import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ShinyButton, Skeleton } from '@/components/ui';
import type { GetFilmDto } from '@/types/api';
import { posterUrl, year, runtime } from '@/utils/tmdb';
import { isPlayable } from '@/utils/video';
import { useImageColor } from '@/hooks/useImageColor';
import { rgbString } from '@/utils/color';
import HeroTrailer from './HeroTrailer';

interface HeroProps {
  film?: GetFilmDto;
  isLoading?: boolean;
  onPlay: (film: GetFilmDto) => void;
  onMoreInfo: (film: GetFilmDto) => void;
}

/** Full-viewport featured-film hero. Uses the poster as a blurred ambient
 *  backdrop (posters are portrait) with a crisp framed poster on the right. */
export default function Hero({ film, isLoading, onPlay, onMoreInfo }: HeroProps) {
  const [muted, setMuted] = useState(true);
  // fall back to the text title if a provided logo image fails to load
  const [logoError, setLogoError] = useState(false);
  useEffect(() => setLogoError(false), [film?.id]);
  // ambient tint sampled from the poster — hooks must run before any early return
  const tint = useImageColor(film ? posterUrl(film.posterUrl, 'w342') : undefined);
  if (isLoading) return <HeroSkeleton />;
  if (!film) return <HeroFallback />;

  const rating = film.imdbRating ?? film.reelRating;
  const backdrop = posterUrl(film.posterUrl, 'w780');
  const hasTrailer = isPlayable(film.trailerUrl);
  const c = tint ? rgbString(tint) : null;

  return (
    <section className="relative -mt-28 flex min-h-[100svh] items-center overflow-hidden">
      {/* auto-playing muted trailer background (poster fallback while loading / none) */}
      <HeroTrailer trailerUrl={film.trailerUrl} posterUrl={backdrop} muted={muted} />

      {/* scrims — a soft left-weighted gradient just for text legibility that still
          lets the trailer + ambient tint show through (not a solid black block),
          plus gentle top/bottom grounding */}
      <div className="absolute inset-0 bg-gradient-to-r from-noir-0/90 via-noir-0/40 to-transparent from-0% via-[46%] to-[75%]" />
      <div className="absolute inset-0 bg-gradient-to-t from-noir-0/85 via-transparent to-noir-0/35" />

      {/* ambient color tint derived from the poster — 'screen' blend lifts the dark
          backdrop toward the film's own dominant hue. Weighted to the right (starts
          past ~30% width) so the right two-thirds bathes in the film's color while
          the left column stays dark for legible text. Sits above the scrims for
          presence, below the content so it never washes out the copy. */}
      {c && (
        <motion.div
          key={c}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1 }}
          aria-hidden
          className="pointer-events-none absolute inset-0"
        >
          <div className="absolute inset-0 mix-blend-screen" style={{ background: `radial-gradient(65% 75% at 70% 38%, rgba(${c}, 0.55), transparent 62%)` }} />
          <div className="absolute inset-0 mix-blend-screen" style={{ background: `linear-gradient(105deg, transparent 18%, rgba(${c}, 0.28) 100%)` }} />
          <div className="absolute inset-0 mix-blend-screen" style={{ background: `linear-gradient(to top, rgba(${c}, 0.18), transparent 45%)` }} />
        </motion.div>
      )}

      <div className="relative mx-auto w-full max-w-6xl px-6 pt-28">
        <div className="max-w-2xl">
          <motion.p
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
            className="eyebrow mb-4"
          >
            Featured today
          </motion.p>
          {film.logoUrl && !logoError ? (
            // transparent PNG title-logo art in place of the plain text title
            <motion.img
              key={film.id}
              src={posterUrl(film.logoUrl)}
              alt={film.title}
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.08 }}
              onError={() => setLogoError(true)}
              className="h-auto max-h-40 w-auto max-w-[85%] object-contain object-left drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)] sm:max-h-52 sm:max-w-xl"
            />
          ) : (
            <motion.h1
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.08 }}
              className="max-w-2xl font-display text-5xl font-extrabold leading-[0.95] tracking-tightest text-white sm:text-7xl"
            >
              {film.title}
            </motion.h1>
          )}

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.18 }}
            className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60"
          >
            {typeof rating === 'number' && rating > 0 && (
              <span className="inline-flex items-center gap-1 font-medium text-white">
                <span className="text-reel-red">★</span> {rating.toFixed(1)}
              </span>
            )}
            {year(film.releaseDate) && <span>{year(film.releaseDate)}</span>}
            {runtime(film.durationMinutes) && <span>· {runtime(film.durationMinutes)}</span>}
            {film.categoryNames?.slice(0, 3).map((c) => <span key={c}>· {c}</span>)}
          </motion.div>

          {film.description && (
            <motion.p
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.26 }}
              className="mt-5 max-w-xl text-base font-light leading-relaxed text-white/65 line-clamp-3"
            >
              {film.description}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.34 }}
            className="mt-8 flex flex-wrap gap-4"
          >
            <ShinyButton size="lg" onClick={() => onPlay(film)}
              leftIcon={<svg width="18" height="18" viewBox="0 0 24 24" className="fill-current"><path d="M8 5v14l11-7z" /></svg>}>
              Play
            </ShinyButton>
            <ShinyButton size="lg" variant="ghost" onClick={() => onMoreInfo(film)}
              leftIcon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>}>
              More Info
            </ShinyButton>
          </motion.div>
        </div>
      </div>

      {/* mute / unmute toggle (Netflix-style, bottom-right) — only if a trailer plays */}
      {hasTrailer && (
        <button
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? 'Unmute trailer' : 'Mute trailer'}
          aria-pressed={!muted}
          className="absolute bottom-6 right-6 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white backdrop-blur transition-colors hover:border-reel-red/60 hover:bg-black/60"
        >
          {muted ? <MutedIcon /> : <SpeakerIcon />}
        </button>
      )}

      {/* scroll cue */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/30">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="animate-bounce">
          <path d="M12 5v14M19 12l-7 7-7-7" />
        </svg>
      </div>
    </section>
  );
}

const SpeakerIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H2v6h4l5 4V5z" />
    <path d="M15.54 8.46a5 5 0 010 7.07M19.07 4.93a10 10 0 010 14.14" />
  </svg>
);
const MutedIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H2v6h4l5 4V5z" />
    <path d="M23 9l-6 6M17 9l6 6" />
  </svg>
);

function HeroSkeleton() {
  return (
    <section className="relative -mt-28 flex min-h-[100svh] items-center">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 pt-28 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-20 w-4/5" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-3/4 max-w-lg" />
          <div className="flex gap-4 pt-3">
            <Skeleton className="h-14 w-40 rounded-full" />
            <Skeleton className="h-14 w-40 rounded-full" />
          </div>
        </div>
        <Skeleton className="hidden aspect-[2/3] w-[300px] justify-self-end lg:block" />
      </div>
    </section>
  );
}

function HeroFallback() {
  return (
    <section className="relative -mt-28 flex min-h-[100svh] items-center">
      <div className="absolute inset-0 bg-gradient-to-b from-ember-900/50 to-noir-0" />
      <div className="relative mx-auto max-w-6xl px-6 pt-28">
        <p className="eyebrow mb-4">Welcome to REEL</p>
        <h1 className="max-w-3xl font-display text-6xl font-extrabold leading-[0.95] tracking-tightest text-white sm:text-8xl">
          Your next <span className="text-red-gradient text-glow">obsession</span> starts here.
        </h1>
        <p className="mt-6 max-w-xl text-lg font-light text-white/60">
          Films, series, duels and a world to unlock. Sign in to start your reel.
        </p>
      </div>
    </section>
  );
}
