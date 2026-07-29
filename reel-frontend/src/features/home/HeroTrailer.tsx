import { useEffect, useRef, useState } from 'react';
import { youTubeId, isDirectVideoFile } from '@/utils/video';

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

/** Load the YouTube IFrame Player API once and resolve when `window.YT` is ready. */
let apiPromise: Promise<any> | null = null;
function loadYouTubeApi(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    if (!document.querySelector('script[data-yt-iframe-api]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.dataset.ytIframeApi = 'true';
      document.head.appendChild(s);
    }
  });
  return apiPromise;
}

/**
 * Muted, auto-playing, looping trailer as the hero background. Trailers are
 * YouTube URLs, so we drive an actual `YT.Player` via the IFrame API and call
 * `playVideo()` on ready — the `autoplay=1` URL param alone is ignored by real
 * browsers for cross-origin iframes, which is why a bare embed shows only the
 * static thumbnail. Muted programmatic playback is always allowed, so this plays
 * without a user gesture. Direct video files use a plain `<video>`, and the
 * blurred poster shows underneath while loading or when there's no trailer.
 *
 * `muted` is controlled by the parent (the hero's mute toggle).
 */
export default function HeroTrailer({
  trailerUrl,
  posterUrl,
  muted,
}: {
  trailerUrl?: string | null;
  posterUrl?: string;
  muted: boolean;
}) {
  const ytId = youTubeId(trailerUrl);
  const isFile = !ytId && isDirectVideoFile(trailerUrl);

  const wrapRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);

  // Build the YouTube player once per video id.
  useEffect(() => {
    if (!ytId || !wrapRef.current) return;
    let cancelled = false;
    let player: any;
    // give the API a plain (non-React-managed) node to replace with its iframe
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
          autoplay: 1, mute: 1, controls: 0, loop: 1, playlist: ytId,
          playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0,
        },
        events: {
          onReady: (e: any) => {
            playerRef.current = e.target;
            e.target.mute();
            e.target.playVideo(); // the crucial call the URL param can't guarantee
            setReady(true);
          },
          onStateChange: (e: any) => {
            // loop backup in case the loop/playlist params are dropped
            if (e.data === YT.PlayerState.ENDED) {
              e.target.seekTo(0);
              e.target.playVideo();
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      try { player?.destroy(); } catch { /* already torn down */ }
      playerRef.current = null;
      host.remove();
      setReady(false);
    };
  }, [ytId]);

  // Apply the parent's mute state to whichever player is active.
  useEffect(() => {
    const p = playerRef.current;
    if (p) {
      try { muted ? p.mute() : p.unMute(); } catch { /* not ready yet */ }
    }
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted, ready]);

  const fade = `transition-opacity duration-700 ${ready ? 'opacity-70' : 'opacity-0'}`;
  // subtle brightness lift so dark trailers read better; the text scrims sit above
  // this layer, so legibility over the copy is unaffected
  const lift = { filter: 'brightness(1.15)' };

  return (
    <div className="absolute inset-0 overflow-hidden bg-noir-0">
      {/* poster fallback — shown while the trailer loads or when there's none */}
      {posterUrl && (
        <img
          src={posterUrl}
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full scale-110 object-cover opacity-40 blur-2xl"
        />
      )}

      {ytId ? (
        <div
          aria-hidden
          style={lift}
          className={`pointer-events-none absolute left-1/2 top-1/2 h-[56.25vw] min-h-screen w-screen min-w-[177.78vh] -translate-x-1/2 -translate-y-1/2 [&_iframe]:h-full [&_iframe]:w-full ${fade}`}
        >
          <div ref={wrapRef} className="h-full w-full" />
        </div>
      ) : isFile ? (
        <video
          ref={videoRef}
          src={trailerUrl!}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden
          style={lift}
          onCanPlay={() => setReady(true)}
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${fade}`}
        />
      ) : null}
    </div>
  );
}
