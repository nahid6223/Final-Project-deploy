import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { youTubeEmbed, isDirectVideoFile } from '@/utils/video';
import type { GetFilmDto } from '@/types/api';

/**
 * Fullscreen in-app player for the ACTUAL film (`videoUrl`) — as opposed to the
 * trailer. Plays a YouTube embed or a direct video file; closes on Esc, the ✕, or
 * a backdrop click. The caller only opens this when the film has a `videoUrl`.
 */
export default function FilmPlayer({ film, onClose }: { film: GetFilmDto | null; onClose: () => void }) {
  useEffect(() => {
    if (!film) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [film, onClose]);

  const url = film?.videoUrl;
  const embed = youTubeEmbed(url, { autoplay: true, controls: true });
  const isFile = isDirectVideoFile(url);

  return (
    <AnimatePresence>
      {film && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black"
        >
          <button
            onClick={onClose}
            aria-label="Close player"
            className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" className="fill-current">
              <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
            </svg>
          </button>

          <div className="h-full w-full max-w-[100vw]">
            {embed ? (
              <iframe
                src={embed}
                title={film.title}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : isFile ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video src={url!} autoPlay controls className="h-full w-full bg-black" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <p className="font-mono text-xs uppercase tracking-widest text-white/40">
                  This film isn’t available to stream.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
