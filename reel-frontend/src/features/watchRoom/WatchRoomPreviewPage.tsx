import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import { posterUrl, runtime } from '@/utils/tmdb';
import { paths } from '@/routes/paths';
import { useRoomPreview } from './hooks';

/** Poster with a film-reel fallback (episodes carry no poster). */
function ContentPoster({ src, title }: { src?: string | null; title: string }) {
  const resolved = posterUrl(src, 'w342');
  return (
    <div className="aspect-[2/3] w-40 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-noir-300">
      {resolved ? (
        <img src={resolved} alt={title} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/20">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 8h18M3 16h18M8 3v18M16 3v18" />
          </svg>
        </div>
      )}
    </div>
  );
}

/**
 * "Before joining" screen, reached via a shared room link (/watch-room/:code/preview). Shows the
 * room + content and a Join button (or an "ended" state). Joining happens on the room page itself.
 */
export default function WatchRoomPreviewPage() {
  const { roomCode = '' } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useRoomPreview(roomCode);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-extrabold text-white">Room not found</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm text-white/50">
          This room code doesn’t exist or the link is broken.
        </p>
        <div className="mt-6 flex justify-center">
          <ShinyButton variant="ghost" size="sm" onClick={() => navigate(paths.home)}>Back home</ShinyButton>
        </div>
      </div>
    );
  }

  const title = data.film?.title ?? data.episode?.title ?? 'Untitled';
  const poster = data.film?.posterUrl ?? null;
  const durationMinutes = data.film?.durationMinutes ?? data.episode?.durationMinutes ?? null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-3xl border border-white/10 bg-noir-100/50 p-6 sm:p-8"
      >
        <p className="eyebrow mb-2">Watch Together</p>
        <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white">{data.name}</h1>

        <div className="mt-6 flex flex-col gap-6 sm:flex-row">
          <ContentPoster src={poster} title={title} />

          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/40">
              {data.film ? 'Film' : 'Episode'}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold text-white">{title}</h2>
            {runtime(durationMinutes) && (
              <p className="mt-1 text-sm text-white/45">{runtime(durationMinutes)}</p>
            )}

            <div className="mt-4 flex items-center gap-2 text-sm text-white/70">
              <span className="inline-flex h-2 w-2 rounded-full bg-reel-red shadow-glow-sm" />
              <span className="font-mono">
                {data.occupiedSeats} / {data.maxSeats} seats filled
              </span>
            </div>

            <div className="mt-auto pt-6">
              {data.isActive ? (
                <ShinyButton onClick={() => navigate(paths.watchRoom(roomCode))} fullWidth>
                  Join Room
                </ShinyButton>
              ) : (
                <div className="rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-center">
                  <p className="text-sm font-medium text-white/70">This room has ended</p>
                  <p className="mt-0.5 text-xs text-white/40">The host closed it or everyone left.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
