import { useEffect, useRef } from 'react';
import { youTubeId, isDirectVideoFile } from '@/utils/video';
import { loadYouTubeApi } from '@/utils/youtubeApi';
import type { WatchRoomAction } from '@/types/api';
import { useWatchRoomStore } from './store';

/**
 * A playback-synced player for a watch room. Unlike the app's fullscreen VideoPlayerOverlay
 * (which only reports progress and exposes no control API), this one is BIDIRECTIONAL:
 *  - local play/pause/seek → `onLocalAction` (the hook relays it as SyncPlayback)
 *  - an incoming remote command (store.remoteAction) is applied to the element
 *
 * Echo loops are prevented with the store's `isSyncSuppressed` flag: while a remote command (or
 * the initial catch-up) is being applied programmatically, the resulting play/pause/seek events
 * are ignored instead of being relayed back out.
 *
 * Direct video files (HTML5 <video>) get exact sync; YouTube sync is best-effort (state changes +
 * a currentTime poll to detect seeks), since the IFrame API doesn't surface seek events.
 */
export default function WatchRoomPlayer({
  url,
  title,
  onLocalAction,
}: {
  url?: string | null;
  title?: string;
  onLocalAction: (action: WatchRoomAction, positionSeconds: number) => void;
}) {
  const ytId = youTubeId(url);
  const isFile = !ytId && isDirectVideoFile(url);

  if (ytId) return <YouTubeSyncPlayer ytId={ytId} onLocalAction={onLocalAction} />;
  if (isFile) return <DirectFileSyncPlayer url={url!} title={title} onLocalAction={onLocalAction} />;

  return (
    <div className="flex aspect-video w-full items-center justify-center rounded-xl border border-white/10 bg-noir-200/60">
      <p className="font-mono text-xs uppercase tracking-widest text-white/40">
        This title isn’t available to stream.
      </p>
    </div>
  );
}

/** How long to hold the echo-guard after a programmatic change, letting its events settle. */
const SUPPRESS_MS = 600;

function suppress(fn: () => void) {
  const store = useWatchRoomStore.getState();
  store.setSyncSuppressed(true);
  fn();
  window.setTimeout(() => useWatchRoomStore.getState().setSyncSuppressed(false), SUPPRESS_MS);
}

/* ------------------------------- direct file ------------------------------- */

function DirectFileSyncPlayer({
  url,
  title,
  onLocalAction,
}: {
  url: string;
  title?: string;
  onLocalAction: (action: WatchRoomAction, positionSeconds: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const remoteAction = useWatchRoomStore((s) => s.remoteAction);
  const initialized = useRef(false);

  // Late-joiner catch-up: seek to the shared position + match play/pause once metadata is ready.
  const onLoadedMetadata = () => {
    if (initialized.current) return;
    initialized.current = true;
    const { playbackPosition, isPlaying } = useWatchRoomStore.getState();
    suppress(() => {
      const v = videoRef.current!;
      if (playbackPosition > 0) v.currentTime = playbackPosition;
      if (isPlaying) void v.play().catch(() => {});
      else v.pause();
    });
  };

  // Apply an incoming remote command.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !remoteAction) return;
    suppress(() => {
      const { action, positionSeconds } = remoteAction;
      if (action === 'seek') {
        if (Math.abs(v.currentTime - positionSeconds) > 0.4) v.currentTime = positionSeconds;
      } else if (action === 'play') {
        if (Math.abs(v.currentTime - positionSeconds) > 1.5) v.currentTime = positionSeconds;
        void v.play().catch(() => {});
      } else if (action === 'pause') {
        if (Math.abs(v.currentTime - positionSeconds) > 0.4) v.currentTime = positionSeconds;
        v.pause();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteAction?.nonce]);

  const emit = (action: WatchRoomAction) => {
    if (useWatchRoomStore.getState().isSyncSuppressed) return;
    const pos = Math.floor(videoRef.current?.currentTime ?? 0);
    useWatchRoomStore.getState().setLocalPlayback(pos, action !== 'pause');
    onLocalAction(action, pos);
  };

  return (
    // eslint-disable-next-line jsx-a11y/media-has-caption
    <video
      ref={videoRef}
      src={url}
      title={title}
      controls
      playsInline
      onLoadedMetadata={onLoadedMetadata}
      onPlay={() => emit('play')}
      onPause={() => emit('pause')}
      onSeeked={() => emit('seek')}
      className="aspect-video w-full rounded-xl bg-black"
    />
  );
}

/* --------------------------------- youtube --------------------------------- */

function YouTubeSyncPlayer({
  ytId,
  onLocalAction,
}: {
  ytId: string;
  onLocalAction: (action: WatchRoomAction, positionSeconds: number) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<any>(null);
  const remoteAction = useWatchRoomStore((s) => s.remoteAction);
  const lastTime = useRef(0);
  const ready = useRef(false);

  useEffect(() => {
    if (!wrapRef.current) return;
    let cancelled = false;
    let poll: number | undefined;
    const host = document.createElement('div');
    host.style.width = '100%';
    host.style.height = '100%';
    wrapRef.current.appendChild(host);

    loadYouTubeApi().then((YT: any) => {
      if (cancelled) return;
      playerRef.current = new YT.Player(host, {
        videoId: ytId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 0, controls: 1, rel: 0, playsinline: 1, modestbranding: 1 },
        events: {
          onReady: (e: any) => {
            ready.current = true;
            const { playbackPosition, isPlaying } = useWatchRoomStore.getState();
            suppress(() => {
              if (playbackPosition > 0) e.target.seekTo(playbackPosition, true);
              if (isPlaying) e.target.playVideo();
              else e.target.pauseVideo();
            });
            lastTime.current = playbackPosition;
          },
          onStateChange: (e: any) => {
            if (useWatchRoomStore.getState().isSyncSuppressed) return;
            const t = Math.floor(e.target.getCurrentTime?.() ?? 0);
            if (e.data === YT.PlayerState.PLAYING) {
              useWatchRoomStore.getState().setLocalPlayback(t, true);
              onLocalAction('play', t);
            } else if (e.data === YT.PlayerState.PAUSED) {
              useWatchRoomStore.getState().setLocalPlayback(t, false);
              onLocalAction('pause', t);
            }
          },
        },
      });
    });

    // Seek detection: the IFrame API has no seek event, so watch for a jump in currentTime that
    // is larger than the poll interval could explain during normal playback.
    poll = window.setInterval(() => {
      const p = playerRef.current;
      if (!ready.current || !p?.getCurrentTime) return;
      const t = p.getCurrentTime();
      if (
        Math.abs(t - lastTime.current) > 1.5 &&
        !useWatchRoomStore.getState().isSyncSuppressed
      ) {
        const pos = Math.floor(t);
        useWatchRoomStore.getState().setLocalPlayback(pos, useWatchRoomStore.getState().isPlaying);
        onLocalAction('seek', pos);
      }
      lastTime.current = t;
    }, 800);

    return () => {
      cancelled = true;
      if (poll) window.clearInterval(poll);
      try {
        playerRef.current?.destroy();
      } catch {
        /* already gone */
      }
      playerRef.current = null;
      host.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytId]);

  useEffect(() => {
    const p = playerRef.current;
    if (!p || !remoteAction) return;
    suppress(() => {
      const { action, positionSeconds } = remoteAction;
      if (action === 'seek') p.seekTo(positionSeconds, true);
      else if (action === 'play') {
        p.seekTo(positionSeconds, true);
        p.playVideo();
      } else if (action === 'pause') p.pauseVideo();
    });
    lastTime.current = remoteAction.positionSeconds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteAction?.nonce]);

  return <div ref={wrapRef} className="aspect-video w-full overflow-hidden rounded-xl bg-black [&_iframe]:h-full [&_iframe]:w-full" />;
}
