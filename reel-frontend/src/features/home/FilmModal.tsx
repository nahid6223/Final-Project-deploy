import Modal from '@/components/ui/Modal';
import { ShinyButton } from '@/components/ui';
import type { GetFilmDto } from '@/types/api';
import { posterUrl, year, runtime } from '@/utils/tmdb';
import { youTubeEmbed } from '@/utils/video';
import { toast } from '@/store/uiStore';

/**
 * Film detail + trailer modal. Stands in for a full detail page (which arrives
 * with the Reviews module). The preview embeds the trailer; the Play button
 * starts the actual film (`videoUrl`) or toasts when there's no stream.
 */
export default function FilmModal({
  film,
  onClose,
  onPlay,
}: {
  film: GetFilmDto | null;
  onClose: () => void;
  onPlay?: (film: GetFilmDto) => void;
}) {
  const embed = youTubeEmbed(film?.trailerUrl, { autoplay: true });
  const rating = film?.imdbRating ?? film?.reelRating;

  return (
    <Modal open={!!film} onClose={onClose} size="lg" title={film?.title}>
      {film && (
        <div className="space-y-4">
          {/* trailer / hero image */}
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-noir-300">
            {embed ? (
              <iframe
                src={embed}
                title={`${film.title} trailer`}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                {film.posterUrl ? (
                  <img src={posterUrl(film.posterUrl, 'w780')} alt={film.title} className="h-full w-full object-cover opacity-70" />
                ) : null}
                <span className="absolute font-mono text-xs uppercase tracking-widest text-white/40">
                  Trailer unavailable
                </span>
              </div>
            )}
          </div>

          {/* meta row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/60">
            {year(film.releaseDate) && <span>{year(film.releaseDate)}</span>}
            {runtime(film.durationMinutes) && <span>· {runtime(film.durationMinutes)}</span>}
            {typeof rating === 'number' && rating > 0 && (
              <span className="inline-flex items-center gap-1">· <span className="text-reel-red">★</span> {rating.toFixed(1)}</span>
            )}
            {film.countryName && <span>· {film.countryName}</span>}
          </div>

          {film.categoryNames?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {film.categoryNames.map((c) => (
                <span key={c} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-xs text-white/60">
                  {c}
                </span>
              ))}
            </div>
          )}

          {film.description && <p className="text-sm leading-relaxed text-white/70">{film.description}</p>}

          <div className="flex gap-3 pt-1">
            <ShinyButton
              onClick={() => {
                if (onPlay) return onPlay(film);
                if (film.videoUrl) window.open(film.videoUrl, '_blank', 'noopener');
                else toast.info('This film isn’t available to stream yet.');
              }}
              leftIcon={
                <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
                  <path d="M8 5v14l11-7z" />
                </svg>
              }
            >
              Play
            </ShinyButton>
          </div>
        </div>
      )}
    </Modal>
  );
}
