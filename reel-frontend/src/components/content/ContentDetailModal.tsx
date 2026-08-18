import { useEffect, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Modal from '@/components/ui/Modal';
import { ShinyButton } from '@/components/ui';
import RatingStars from '@/components/ui/RatingStars';
import { filmsService, seriesService, actorsService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { useContentModal } from './ContentModalContext';
import { paths } from '@/routes/paths';
import { posterUrl, year, runtime } from '@/utils/tmdb';
import { isFuture } from '@/utils/date';
import { youTubeEmbed, isPlayable } from '@/utils/video';
import WatchTogetherButton from '@/features/watchRoom/WatchTogetherButton';
import { cn } from '@/utils/cn';
import { toast } from '@/store/uiStore';
import type { GetFilmDto, GetSeriesDto, Guid } from '@/types/api';
import {
  useWatchHistory,
  findWatchRow,
  useRecordWatch,
  useUnwatch,
  useFilmWatchlist,
  useSeriesWatchlist,
  useToggleFilmWatchlist,
  useToggleSeriesWatchlist,
  useMyReview,
  useSaveReview,
  useSeriesWatchState,
  useSetSeriesWatched,
} from './hooks';
import WatchCountDropdown from './WatchCountDropdown';
import AddToListButton from './AddToListButton';
import SeriesEpisodes from './SeriesEpisodes';

export type ContentTarget =
  | { kind: 'film'; film?: GetFilmDto; id?: Guid }
  | { kind: 'series'; series?: GetSeriesDto; id?: Guid };

/** Secondary glass action button (Watched / Watchlist) with an active state. */
function ActionButton({
  active,
  onClick,
  icon,
  children,
  disabled,
}: {
  active?: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors',
        active
          ? 'border-reel-red/60 bg-reel-red/15 text-white shadow-glow-sm'
          : 'border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30 hover:text-white',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      {icon}
      {children}
    </button>
  );
}

const CheckIcon = ({ filled }: { filled?: boolean }) =>
  filled ? (
    <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm-1.2 14.2-3.5-3.5 1.4-1.4 2.1 2.1 4.9-4.9 1.4 1.4-6.3 6.3z" /></svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 6 9 17l-5-5" /></svg>
  );

const PlusIcon = ({ added }: { added?: boolean }) =>
  added ? (
    <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" /></svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>
  );

/** Poster/trailer hero + meta shared by both film and series views. */
function DetailBody({
  title,
  trailerUrl,
  poster,
  releaseDate,
  durationMinutes,
  rating,
  countryName,
  categoryNames,
  description,
  seasonsLine,
  actions,
  cast,
  collection,
  review,
}: {
  title: string;
  trailerUrl?: string | null;
  poster?: string | null;
  releaseDate?: string;
  durationMinutes?: number;
  rating?: number | null;
  countryName?: string;
  categoryNames?: string[];
  description?: string | null;
  seasonsLine?: string;
  actions: ReactNode;
  cast?: ReactNode;
  collection?: ReactNode;
  review?: ReactNode;
}) {
  const embed = youTubeEmbed(trailerUrl, { autoplay: true });
  return (
    <div className="space-y-4">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-noir-300">
        {embed ? (
          <iframe
            src={embed}
            title={`${title} trailer`}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            {poster ? (
              <img src={posterUrl(poster, 'w780')} alt={title} className="h-full w-full object-cover opacity-70" />
            ) : null}
            <span className="absolute font-mono text-xs uppercase tracking-widest text-white/40">Trailer unavailable</span>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
        {releaseDate && year(releaseDate) && <span>{year(releaseDate)}</span>}
        {seasonsLine && <span>· {seasonsLine}</span>}
        {typeof durationMinutes === 'number' && runtime(durationMinutes) && <span>· {runtime(durationMinutes)}</span>}
        {typeof rating === 'number' && rating > 0 && (
          <span className="inline-flex items-center gap-1">· <span className="text-reel-red">★</span> {rating.toFixed(1)}</span>
        )}
        {countryName && <span>· {countryName}</span>}
      </div>

      {categoryNames && categoryNames.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {categoryNames.map((c) => (
            <span key={c} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-white/60">{c}</span>
          ))}
        </div>
      )}

      {description && <p className="text-sm leading-relaxed text-white/70">{description}</p>}

      {actions}

      {cast}

      {collection}

      {review}
    </div>
  );
}

/** A single cast portrait: a 2:3 poster-style photo with an initial-letter
 *  underlay that shows through when the image is missing or fails to load
 *  (backend seed data stores junk like `"string"` for photo URLs). */
function CastCard({ name, photoUrl, characterName, onClick }: {
  name: string;
  photoUrl?: string | null;
  characterName?: string | null;
  onClick: () => void;
}) {
  const initial = (name.trim().charAt(0) || '?').toUpperCase();
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col text-left"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-red-sheen ring-1 ring-white/10 transition-transform group-hover:-translate-y-0.5 group-hover:ring-white/25">
        <div className="absolute inset-0 flex items-center justify-center text-xl font-semibold text-white/90">
          {initial}
        </div>
        {photoUrl && (
          <img
            src={posterUrl(photoUrl, 'w342')}
            alt=""
            className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        )}
      </div>
      <span className="mt-2 block truncate text-sm font-medium text-white/90">{name}</span>
      {characterName && (
        <span className="block truncate text-xs text-white/45">as {characterName}</span>
      )}
    </button>
  );
}

/** Cast grid for a film/series — portrait photos with name + character below,
 *  arranged poster-style, up to 12 then a "Show more" toggle. Clicking a member
 *  opens their actor detail page. */
function CastSection({ kind, id }: { kind: 'film' | 'series'; id: Guid }) {
  const navigate = useNavigate();
  const modal = useContentModal();
  const [expanded, setExpanded] = useState(false);

  const { data } = useQuery({
    queryKey: ['cast', kind, id],
    queryFn: () => (kind === 'film' ? actorsService.filmCast(id) : actorsService.seriesCast(id)),
    staleTime: 5 * 60_000,
  });

  const cast = [...(data ?? [])].sort((a, b) => a.order - b.order);
  if (cast.length === 0) return null;

  const shown = expanded ? cast : cast.slice(0, 12);

  const openActor = (actorId: Guid) => {
    modal.close(); // close the modal so we land cleanly on the actor page
    navigate(paths.actor(actorId));
  };

  return (
    <div className="border-t border-white/5 pt-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/40">Cast</h3>
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
        {shown.map((c) => (
          <CastCard
            key={c.actorId}
            name={c.actorName}
            photoUrl={c.photoUrl}
            characterName={c.characterName}
            onClick={() => openActor(c.actorId)}
          />
        ))}
      </div>
      {cast.length > 12 && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-3 text-xs font-medium text-reel-red transition-colors hover:text-reel-red-soft"
        >
          {expanded ? 'Show less' : `Show all ${cast.length}`}
        </button>
      )}
    </div>
  );
}

/**
 * Franchise / collection row for a film — the films in the same TMDB collection that
 * exist in our catalog, in story order, as a horizontal scroll of poster cards with a
 * position badge (1, 2, 3…). Same card treatment as the Cast portraits. Hidden entirely
 * when the film is standalone or only one catalog entry exists (backend returns 204 →
 * null). Clicking a card swaps the modal to that film; the current film is highlighted.
 */
function CollectionSection({ filmId }: { filmId: Guid }) {
  const modal = useContentModal();

  const { data } = useQuery({
    queryKey: ['collection', filmId],
    queryFn: () => filmsService.collection(filmId),
    staleTime: 5 * 60_000,
  });

  if (!data || data.films.length < 2) return null;

  return (
    <div className="border-t border-white/5 pt-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/40">{data.name}</h3>
      <div className="no-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-1">
        {data.films.map((f) => {
          const current = f.id === filmId;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => modal.openFilmById(f.id)}
              className="group w-28 shrink-0 text-left sm:w-32"
            >
              <div
                className={cn(
                  'relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-red-sheen ring-1 transition-transform group-hover:-translate-y-0.5',
                  current ? 'ring-2 ring-reel-red/70' : 'ring-white/10 group-hover:ring-white/25',
                )}
              >
                <span className="absolute left-1.5 top-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-xs font-bold text-white ring-1 ring-white/20 backdrop-blur-sm">
                  {f.position}
                </span>
                {f.posterUrl && (
                  <img
                    src={posterUrl(f.posterUrl, 'w342')}
                    alt=""
                    className="relative h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
              </div>
              <span className={cn('mt-2 block truncate text-sm font-medium', current ? 'text-reel-red' : 'text-white/90')}>
                {f.title}
              </span>
              {f.releaseYear && <span className="block text-xs text-white/45">{f.releaseYear}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * "Your Review" editor — the current user's own rating (1–10) + text for this
 * title, pre-filled if one exists (create-or-update via the unique user+content
 * path). Shows ONLY the caller's review; there is no public feed in the modal.
 */
function YourReview({ target }: { target: { filmId?: Guid; seriesId?: Guid } }) {
  const userId = useCurrentUserId();
  const { data, isLoading } = useMyReview(target);
  const save = useSaveReview();

  const [rating, setRating] = useState(0); // 0 = unset
  const [comment, setComment] = useState('');

  // Sync local editor state whenever the loaded review (or title) changes.
  useEffect(() => {
    setRating(data?.rating ?? 0);
    setComment(data?.comment ?? '');
  }, [data]);

  if (!userId) {
    return (
      <div className="border-t border-white/5 pt-4">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-widest text-white/40">Your Review</h3>
        <p className="text-sm text-white/50">Sign in to rate and review this title.</p>
      </div>
    );
  }

  const hasExisting = !!data;
  const dirty = rating !== (data?.rating ?? 0) || comment.trim() !== (data?.comment ?? '').trim();
  const canSave = (rating > 0 || comment.trim().length > 0) && dirty && !save.isPending;

  const onSave = () => {
    if (!canSave) return;
    save.mutate(
      { ...target, rating: rating > 0 ? rating : null, comment: comment.trim() || null },
      { onSuccess: () => toast.success(hasExisting ? 'Review updated.' : 'Review saved.') },
    );
  };

  return (
    <div className="border-t border-white/5 pt-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/40">Your Review</h3>

      {isLoading ? (
        <div className="h-24 animate-pulse rounded-xl bg-white/5" />
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <RatingStars value={rating} max={10} size={22} onChange={setRating} />
            <span className="text-sm text-white/50">{rating > 0 ? `${rating}/10` : 'Not rated'}</span>
            {rating > 0 && (
              <button
                type="button"
                onClick={() => setRating(0)}
                className="text-xs text-white/40 transition-colors hover:text-white/70"
              >
                Clear
              </button>
            )}
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            placeholder="Share your thoughts on this title…"
            className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
          />

          <div className="flex items-center gap-3">
            <ShinyButton onClick={onSave} disabled={!canSave}>
              {save.isPending ? 'Saving…' : hasExisting ? 'Update Review' : 'Save Review'}
            </ShinyButton>
            {hasExisting && !dirty && <span className="text-xs text-white/40">Your review is saved.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function FilmView({ film, onPlay }: { film: GetFilmDto; onPlay: (f: GetFilmDto) => void }) {
  const userId = useCurrentUserId();
  const history = useWatchHistory();
  const record = useRecordWatch();
  const unwatch = useUnwatch();
  const filmWl = useFilmWatchlist();
  const toggleWl = useToggleFilmWatchlist();

  const row = findWatchRow(history.data, { filmId: film.id });
  const watched = !!row?.isCompleted;
  const savedCount = row?.watchCount ?? 1;
  const inWatchlist = !!filmWl.data?.some((w) => w.filmId === film.id);
  const watchPending = record.isPending || unwatch.isPending;

  const requireAuth = () => {
    if (!userId) {
      toast.info('Sign in to track your watches.');
      return false;
    }
    return true;
  };

  // Toggle: mark watched when not, un-mark when already watched.
  const toggleWatched = () => {
    if (!requireAuth()) return;
    if (watched) {
      unwatch.mutate(
        { filmId: film.id },
        { onSuccess: () => toast.success(`Removed “${film.title}” from watched.`) },
      );
    } else {
      record.mutate(
        { filmId: film.id, durationMinutes: film.durationMinutes, watchCount: 1 },
        { onSuccess: () => toast.success(`Marked “${film.title}” as watched.`) },
      );
    }
  };

  const setCount = (n: number) => {
    if (!requireAuth()) return;
    record.mutate({ filmId: film.id, durationMinutes: film.durationMinutes, watchCount: n });
  };

  const toggleWatchlist = () => {
    if (!requireAuth()) return;
    toggleWl.mutate(
      { filmId: film.id, inList: inWatchlist },
      { onSuccess: () => toast.success(inWatchlist ? 'Removed from watchlist.' : 'Added to watchlist.') },
    );
  };

  const rating = film.imdbRating ?? film.reelRating;
  // Unreleased films can't be watched or reviewed — hide those actions entirely.
  const upcoming = isFuture(film.releaseDate);

  return (
    <DetailBody
      title={film.title}
      trailerUrl={film.trailerUrl}
      poster={film.posterUrl}
      releaseDate={film.releaseDate}
      durationMinutes={film.durationMinutes}
      rating={rating}
      countryName={film.countryName}
      categoryNames={film.categoryNames}
      description={film.description}
      actions={
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <ShinyButton
              onClick={() => onPlay(film)}
              leftIcon={<svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><path d="M8 5v14l11-7z" /></svg>}
            >
              Play
            </ShinyButton>

            {/* Sync watch party — show whenever there's ANY playable source. Most catalog films
                (TMDB imports) have no full videoUrl, only a YouTube trailerUrl, so fall back to it
                — the room plays the trailer in sync rather than the feature being unavailable. */}
            {(isPlayable(film.videoUrl) || isPlayable(film.trailerUrl)) && (
              <WatchTogetherButton filmId={film.id} contentTitle={film.title} />
            )}

            {!upcoming && (
              <ActionButton active={watched} onClick={toggleWatched} disabled={watchPending} icon={<CheckIcon filled={watched} />}>
                {watched ? 'Watched' : 'Mark watched'}
              </ActionButton>
            )}

            {/* Hide watchlist once watched — no need to watchlist something already seen. */}
            {!watched && (
              <ActionButton active={inWatchlist} onClick={toggleWatchlist} disabled={toggleWl.isPending} icon={<PlusIcon added={inWatchlist} />}>
                {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
              </ActionButton>
            )}

            <AddToListButton filmId={film.id} />
          </div>

          {/* WatchCount selector — only after the film is marked watched */}
          {watched && (
            <WatchCountDropdown value={savedCount} onChange={setCount} disabled={record.isPending} />
          )}
        </div>
      }
      cast={<CastSection kind="film" id={film.id} />}
      collection={<CollectionSection filmId={film.id} />}
      review={upcoming ? undefined : <YourReview target={{ filmId: film.id }} />}
    />
  );
}

function SeriesView({ series }: { series: GetSeriesDto }) {
  const userId = useCurrentUserId();
  const seriesWl = useSeriesWatchlist();
  const toggleWl = useToggleSeriesWatchlist();
  const inWatchlist = !!seriesWl.data?.some((w) => w.seriesId === series.id);

  // Series-level watched is derived: ON only when every episode across all seasons is completed.
  const watchState = useSeriesWatchState(series.id);
  const setSeriesWatched = useSetSeriesWatched();
  const total = watchState.data?.total ?? 0;
  const watchedAll = total > 0 && watchState.data?.watched === total;

  const requireAuth = () => {
    if (!userId) {
      toast.info('Sign in to track your watches.');
      return false;
    }
    return true;
  };

  const toggleWatchlist = () => {
    if (!requireAuth()) return;
    toggleWl.mutate(
      { seriesId: series.id, inList: inWatchlist },
      { onSuccess: () => toast.success(inWatchlist ? 'Removed from watchlist.' : 'Added to watchlist.') },
    );
  };

  // Cascade: marking the series watched marks ALL episodes; un-marking unwatches ALL of them.
  const toggleSeriesWatched = () => {
    if (!requireAuth()) return;
    setSeriesWatched.mutate(
      { seriesId: series.id, watched: !watchedAll },
      {
        onSuccess: () =>
          toast.success(watchedAll ? `Removed “${series.title}” from watched.` : `Marked all of “${series.title}” as watched.`),
      },
    );
  };

  const rating = series.imdbRating ?? series.reelRating;
  const seasonsLine = `${series.seasonsCount} season${series.seasonsCount === 1 ? '' : 's'}`;
  // Unreleased series can't be watched or reviewed — hide those actions entirely.
  const upcoming = isFuture(series.releaseDate);

  return (
    <DetailBody
      title={series.title}
      trailerUrl={series.trailerUrl}
      poster={series.posterUrl}
      releaseDate={series.releaseDate}
      rating={rating}
      countryName={series.countryName}
      categoryNames={series.categoryNames}
      description={series.description}
      seasonsLine={seasonsLine}
      actions={
        <div className="flex flex-wrap items-center gap-3 pt-1">
          {/* Only meaningful once the series is released AND actually has episodes. */}
          {!upcoming && total > 0 && (
            <ActionButton
              active={watchedAll}
              onClick={toggleSeriesWatched}
              disabled={setSeriesWatched.isPending || watchState.isLoading}
              icon={<CheckIcon filled={watchedAll} />}
            >
              {watchedAll ? 'Watched' : 'Mark watched'}
            </ActionButton>
          )}
          <ActionButton active={inWatchlist} onClick={toggleWatchlist} disabled={toggleWl.isPending} icon={<PlusIcon added={inWatchlist} />}>
            {inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
          </ActionButton>
          <AddToListButton seriesId={series.id} />
        </div>
      }
      cast={<CastSection kind="series" id={series.id} />}
      review={
        <>
          <SeriesEpisodes seriesId={series.id} />
          {!upcoming && <YourReview target={{ seriesId: series.id }} />}
        </>
      }
    />
  );
}

/**
 * The app-wide film/series detail modal. Opened from any poster card via the
 * ContentModal context. Films get Play + Watched + Watchlist + WatchCount; series
 * get details + Watchlist (the backend can't mark a whole series watched).
 */
export default function ContentDetailModal({
  target,
  onClose,
  onPlay,
}: {
  target: ContentTarget | null;
  onClose: () => void;
  onPlay: (film: GetFilmDto) => void;
}) {
  const isFilm = target?.kind === 'film';
  const isSeries = target?.kind === 'series';

  const filmId = isFilm ? target.film?.id ?? target.id : undefined;
  const seriesId = isSeries ? target.series?.id ?? target.id : undefined;

  const filmQuery = useQuery({
    queryKey: ['film', filmId],
    queryFn: () => filmsService.get(filmId!),
    enabled: isFilm && !target.film && !!filmId,
  });
  const seriesQuery = useQuery({
    queryKey: ['series', seriesId],
    queryFn: () => seriesService.get(seriesId!),
    enabled: isSeries && !target.series && !!seriesId,
  });

  const film = isFilm ? target.film ?? filmQuery.data : undefined;
  const series = isSeries ? target.series ?? seriesQuery.data : undefined;
  const loading = (isFilm && !film) || (isSeries && !series);
  const title = film?.title ?? series?.title;

  return (
    <Modal open={!!target} onClose={onClose} size="lg" title={title}>
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <span className="h-2 w-2 animate-pulse rounded-full bg-reel-red shadow-glow-sm" />
        </div>
      ) : film ? (
        <FilmView film={film} onPlay={onPlay} />
      ) : series ? (
        <SeriesView series={series} />
      ) : null}
    </Modal>
  );
}
