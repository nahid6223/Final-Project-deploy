import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { youTubeId, isDirectVideoFile } from '@/utils/video';
import { loadYouTubeApi } from '@/utils/youtubeApi';

/**
 * Fullscreen in-app player for any playable source (`url`). Resumes at
 * `startPositionSeconds` and reports playback position via `onProgress` every
 * ~15s (and once more on close). Uses a real `YT.Player` for YouTube (to seek +
 * read `getCurrentTime()`) and the `<video>` element's `currentTime` for direct
 * files. Shared by the film player and per-episode playback.
 *
 * `sourceKey` should be a stable identity for the current source (a film/episode
 * id); it keys the player (re)initialization so switching sources tears the old
 * one down cleanly. Defaults to the url.
 */
const SAVE_INTERVAL_MS = 15_000;

export default function VideoPlayerOverlay({
  open,
  url,
  title,
  sourceKey,
  startPositionSeconds = 0,
  onProgress,
  onClose,
}: {
  open: boolean;
  url?: string | null;
  title?: string;
  sourceKey?: string;
  startPositionSeconds?: number;
  onProgress?: (seconds: number) => void;
  onClose: () => void;
}) {
  const ytId = youTubeId(url);
  const isFile = !ytId && isDirectVideoFile(url);
  const key = sourceKey ?? url ?? '';

  const wrapRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<any>(null);
  const lastPosRef = useRef(0);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;

  // Flush the latest known position to the caller (ignore 0 / not-yet-started).
  const report = () => {
    const s = Math.floor(lastPosRef.current);
    if (s > 0) onProgressRef.current?.(s);
  };

  // Esc closes the player.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // YouTube: build a real player so we can seek + poll getCurrentTime().
  useEffect(() => {
    if (!open || !ytId || !wrapRef.current) return;
    lastPosRef.current = 0;
    let cancelled = false;
    let player: any;
    let interval: number | undefined;

    const host = document.createElement('div');
    host.style.width = '100%';
    host.style.height = '100%';
    wrapRef.current.appendChild(host);

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      player = new YT.Player(host, {
        videoId: ytId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 1,
          controls: 1,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          start: Math.floor(startPositionSeconds),
        },
        events: {
          onReady: (e: any) => {
            playerRef.current = e.target;
            if (startPositionSeconds > 0) e.target.seekTo(startPositionSeconds, true);
            e.target.playVideo();
          },
        },
      });

      interval = window.setInterval(() => {
        try {
          const t = playerRef.current?.getCurrentTime?.();
          if (typeof t === 'number' && t > 0) {
            lastPosRef.current = t;
            report();
          }
        } catch {
          /* player not ready */
        }
      }, SAVE_INTERVAL_MS);
    });

    return () => {
      cancelled = true;
      if (interval) window.clearInterval(interval);
      try {
        const t = playerRef.current?.getCurrentTime?.();
        if (typeof t === 'number' && t > 0) lastPosRef.current = t;
      } catch {
        /* ignore */
      }
      report();
      try {
        player?.destroy();
      } catch {
        /* already torn down */
      }
      playerRef.current = null;
      host.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ytId, open]);

  // Direct video file: seek on load, poll currentTime, flush on close.
  useEffect(() => {
    if (!open || !isFile) return;
    const v = videoRef.current;
    if (!v) return;
    lastPosRef.current = 0;

    const onLoaded = () => {
      if (startPositionSeconds > 0) v.currentTime = startPositionSeconds;
    };
    const onTime = () => {
      lastPosRef.current = v.currentTime;
    };
    v.addEventListener('loadedmetadata', onLoaded);
    v.addEventListener('timeupdate', onTime);
    const interval = window.setInterval(report, SAVE_INTERVAL_MS);

    return () => {
      window.clearInterval(interval);
      report();
      v.removeEventListener('loadedmetadata', onLoaded);
      v.removeEventListener('timeupdate', onTime);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isFile, open, startPositionSeconds]);

  return (
    <AnimatePresence>
      {open && (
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
            {ytId ? (
              <div ref={wrapRef} className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full" />
            ) : isFile ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption
              <video ref={videoRef} src={url!} autoPlay controls className="h-full w-full bg-black" title={title} />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <p className="font-mono text-xs uppercase tracking-widest text-white/40">
                  This title isn’t available to stream.
                </p>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
