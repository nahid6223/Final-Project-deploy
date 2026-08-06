import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import { actorsService } from '@/api/services';
import { posterUrl, year } from '@/utils/tmdb';
import type { FilmographyItemDto } from '@/types/api';

function fmtDate(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** Whole-year age from `birth` to `at` (defaults to now). */
function ageAt(birthIso: string, atIso?: string | null): number {
  const b = new Date(birthIso);
  const a = atIso ? new Date(atIso) : new Date();
  let age = a.getFullYear() - b.getFullYear();
  const m = a.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && a.getDate() < b.getDate())) age--;
  return age;
}

const OscarBadge = () => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/40">
    <svg width="13" height="13" viewBox="0 0 24 24" className="fill-current">
      <path d="M18 2H6v2H2v3a4 4 0 004 4 6 6 0 005 5.9V19H8v2h8v-2h-3v-2.1A6 6 0 0018 11a4 4 0 004-4V4h-4V2z" />
    </svg>
    Oscar winner
  </span>
);

function PhotoBlock({ name, src }: { name: string; src?: string | null }) {
  const url = posterUrl(src);
  return (
    <div className="relative h-56 w-40 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-noir-200 shadow-[0_16px_50px_-16px_rgba(0,0,0,0.8)]">
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 font-display text-6xl font-extrabold text-white/10">
        {(name.trim().charAt(0) || '?').toUpperCase()}
      </div>
      {url && (
        <img src={url} alt={name} className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      )}
    </div>
  );
}

export default function ActorDetailPage() {
  const { id } = useParams();
  const modal = useContentModal();

  const { data: actor, isLoading, isError } = useQuery({
    queryKey: ['actor', id],
    queryFn: () => actorsService.get(id!),
    enabled: !!id,
    retry: false,
  });

  if (isLoading) return <ActorSkeleton />;
  if (isError || !actor) {
    return (
      <div className="mx-auto max-w-5xl px-6 pt-10 pb-16">
        <EmptyState title="Actor not found" description="This actor doesn’t exist or is no longer available." />
      </div>
    );
  }

  // Life / age line
  let lifeLine = '';
  if (actor.dateOfBirth && actor.dateOfDeath) {
    lifeLine = `Born ${fmtDate(actor.dateOfBirth)} — Died ${fmtDate(actor.dateOfDeath)} (aged ${ageAt(actor.dateOfBirth, actor.dateOfDeath)})`;
  } else if (actor.dateOfBirth) {
    lifeLine = `Born ${fmtDate(actor.dateOfBirth)} · ${ageAt(actor.dateOfBirth)} years old`;
  }

  const openItem = (item: FilmographyItemDto) =>
    item.type === 'Film' ? modal.openFilmById(item.id) : modal.openSeriesById(item.id);

  const filmography = [...actor.filmography].sort((a, b) => +new Date(b.releaseDate) - +new Date(a.releaseDate));

  // Stat row computed from filmography (client-side).
  const filmCount = actor.filmography.filter((f) => f.type === 'Film').length;
  const seriesCount = actor.filmography.filter((f) => f.type === 'Series').length;
  const statParts = [
    filmCount > 0 ? `${filmCount} Film${filmCount === 1 ? '' : 's'}` : null,
    seriesCount > 0 ? `${seriesCount} Series` : null,
    actor.hasWonOscar ? '1 Oscar' : null,
  ].filter(Boolean) as string[];

  const backdrop = posterUrl(actor.photoUrl);

  return (
    <div className="mx-auto max-w-5xl px-6 pb-16">
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative flex flex-col items-center gap-6 pt-6 text-center sm:flex-row sm:items-end sm:text-left"
      >
        {/* Blurred photo backdrop filling the hero area (breaks out to viewport width). */}
        {backdrop && (
          <div
            aria-hidden
            className="pointer-events-none absolute -top-28 bottom-0 left-1/2 -z-10 w-screen -translate-x-1/2 overflow-hidden"
          >
            <img src={backdrop} alt="" className="h-full w-full scale-110 object-cover opacity-25 blur-2xl" />
            <div className="absolute inset-0 bg-gradient-to-b from-noir-0/50 via-noir-0/60 to-noir-0" />
          </div>
        )}

        <PhotoBlock name={actor.fullName} src={actor.photoUrl} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow mb-2">Actor</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">{actor.fullName}</h1>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-sm text-white/60 sm:justify-start">
            {lifeLine && <span>{lifeLine}</span>}
            {actor.countryName && <span>· {actor.countryName}</span>}
          </div>
          {actor.hasWonOscar && <div className="mt-3 flex justify-center sm:justify-start"><OscarBadge /></div>}
          {statParts.length > 0 && (
            <p className="mt-3 text-sm font-medium text-white/80">{statParts.join(' · ')}</p>
          )}
        </div>
      </motion.header>

      {/* Bio lives in its own full-width block below the photo+info row, so a long description
          can't stretch the top section or push the photo out of alignment. */}
      {actor.bio && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-2xl font-bold tracking-tight text-white">Biography</h2>
          <p className="whitespace-pre-line text-sm leading-relaxed text-white/70">{actor.bio}</p>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-4 font-display text-2xl font-bold tracking-tight text-white">Filmography</h2>
        {filmography.length === 0 ? (
          <EmptyState title="No known titles" description="We don’t have any films or series for this actor yet." />
        ) : (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {filmography.map((item) => {
              const y = year(item.releaseDate);
              const character = item.characterName?.trim();
              return (
                <PosterCard
                  key={`${item.type}-${item.id}`}
                  title={item.title}
                  posterUrl={posterUrl(item.posterUrl)}
                  rating={item.imdbRating}
                  subtitle={[character ? `as ${character}` : null, y || null].filter(Boolean).join(' · ') || undefined}
                  fullWidth
                  onClick={() => openItem(item)}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function ActorSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-6 pb-16">
      <div className="flex flex-col items-center gap-6 pt-6 sm:flex-row sm:items-end">
        <Skeleton className="h-56 w-40 rounded-2xl" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mt-12 grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, i) => <PosterSkeleton key={i} />)}
      </div>
    </div>
  );
}
