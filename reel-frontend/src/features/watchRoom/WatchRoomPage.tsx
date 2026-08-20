import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import { paths } from '@/routes/paths';
import WatchRoomPlayer from './WatchRoomPlayer';
import CinemaHall from './CinemaHall';
// The 3D hall pulls in three.js — lazy so it (and the ~2.9 MB model) never touch the initial bundle,
// and only desktop viewports mount it. While its chunk loads, the static CinemaHall stands in.
const CinemaHall3D = lazy(() => import('./CinemaHall3D'));
import WatchRoomChat from './WatchRoomChat';
import RoomSettings from './RoomSettings';
import { useRoomPreview } from './hooks';
import { useWatchRoomConnection, type ConnectionState } from './useWatchRoomConnection';
import { useWatchRoomStore, type RoomContent } from './store';

const STATE_DOT: Record<ConnectionState, string> = {
  connecting: 'bg-amber-400',
  connected: 'bg-emerald-400',
  reconnecting: 'bg-amber-400',
  disconnected: 'bg-reel-red',
};

const STATE_LABEL: Record<ConnectionState, string> = {
  connecting: 'Connecting…',
  connected: 'Live',
  reconnecting: 'Reconnecting…',
  disconnected: 'Disconnected',
};

export default function WatchRoomPage() {
  const { roomCode = '' } = useParams();
  const navigate = useNavigate();
  const previewQ = useRoomPreview(roomCode);
  const preview = previewQ.data;

  const participants = useWatchRoomStore((s) => s.participants);
  const chatMessages = useWatchRoomStore((s) => s.chatMessages);
  const mySeatNumber = useWatchRoomStore((s) => s.mySeatNumber);
  const maxSeats = useWatchRoomStore((s) => s.maxSeats);
  const setRoomMeta = useWatchRoomStore((s) => s.setRoomMeta);
  const reset = useWatchRoomStore((s) => s.reset);

  const fsRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  // Desktop (>640px) gets the real-time 3D cinema; narrow viewports keep the lighter static hall.
  const [use3D, setUse3D] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 641px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 641px)');
    const apply = () => setUse3D(mq.matches);
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);
  // Local override for what plays in the room (via the settings popover). Local-only for now.
  const [videoOverride, setVideoOverride] = useState<string | null>(null);

  const { connectionState, leaveRoom, syncPlayback, sendChatMessage } = useWatchRoomConnection(roomCode, (message) => {
    toast.error(message);
    navigate(paths.watchRoomPreview(roomCode), { replace: true });
  });

  // Leave: fire the leave flow and go home — the same behaviour as the header back arrow (and the
  // hook's unmount cleanup also leaves, so this is belt-and-braces).
  const handleLeave = () => {
    leaveRoom();
    navigate(paths.home);
  };

  // Seed room metadata from the REST preview (content source, seat cap, name). Bounce to the
  // preview screen if the room has already ended (don't attempt to seat into a dead room).
  useEffect(() => {
    if (!preview) return;
    if (!preview.isActive) {
      navigate(paths.watchRoomPreview(roomCode), { replace: true });
      return;
    }
    const content: RoomContent | null = preview.film
      ? {
          kind: 'film',
          title: preview.film.title,
          posterUrl: preview.film.posterUrl,
          // Fall back to the trailer when there's no full film source (most TMDB-imported films).
          videoUrl: preview.film.videoUrl ?? preview.film.trailerUrl,
          durationMinutes: preview.film.durationMinutes,
        }
      : preview.episode
        ? {
            kind: 'episode',
            title: preview.episode.title,
            posterUrl: null,
            videoUrl: preview.episode.videoUrl,
            durationMinutes: preview.episode.durationMinutes,
          }
        : null;
    if (content) setRoomMeta({ roomName: preview.name, content, maxSeats: preview.maxSeats });
  }, [preview, roomCode, navigate, setRoomMeta]);

  // Clear shared state when leaving the page (the hook also fires LeaveRoom + stops the socket).
  useEffect(() => () => reset(), [reset]);

  // Track fullscreen so the button reflects the real state (Esc also exits).
  useEffect(() => {
    const onFs = () => setIsFullscreen(document.fullscreenElement === fsRef.current);
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    const el = fsRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void el.requestFullscreen().catch(() => {});
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(roomCode.toUpperCase()).then(
      () => toast.success('Room code copied.'),
      () => toast.info(`Room code: ${roomCode.toUpperCase()}`),
    );
  };

  const videoUrl = useMemo(
    // Films fall back to their trailer when there's no full video source; episodes have no trailer.
    () => preview?.film?.videoUrl ?? preview?.film?.trailerUrl ?? preview?.episode?.videoUrl ?? null,
    [preview],
  );
  const title = preview?.film?.title ?? preview?.episode?.title ?? '';
  const connected = connectionState === 'connected';

  return (
    <div ref={fsRef} className="min-h-screen bg-noir-0">
      <div className={cn('mx-auto w-full max-w-7xl px-4 py-6', isFullscreen && 'flex h-screen max-w-none flex-col py-4')}>
        {/* header */}
        <div className={cn('flex items-center gap-3', isFullscreen ? 'mb-2 shrink-0' : 'mb-4')}>
          <button
            type="button"
            onClick={handleLeave}
            aria-label="Leave room"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-white/30 hover:text-white"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-display text-lg font-extrabold tracking-tight text-white">
              {preview?.name ?? 'Watch Room'}
            </h1>
            <div className="flex items-center gap-2 text-xs text-white/45">
              <span className={cn('h-1.5 w-1.5 rounded-full', STATE_DOT[connectionState])} />
              <span>{STATE_LABEL[connectionState]}</span>
              <span className="text-white/20">·</span>
              <span className="font-mono tracking-widest text-white/60">{roomCode.toUpperCase()}</span>
            </div>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={copyCode}
              className="hidden items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/75 transition-colors hover:border-white/30 hover:text-white sm:flex"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="9" width="11" height="11" rx="2" />
                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
              </svg>
              Copy code
            </button>
            {!isFullscreen && (
              <RoomSettings hasOverride={videoOverride !== null} onApply={setVideoOverride} onReset={() => setVideoOverride(null)} />
            )}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-reel-red/50 hover:text-white"
            >
              {isFullscreen ? (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3" />
                </svg>
              ) : (
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* body: player + seats | chat.
            Windowed → responsive grid. Fullscreen → a full-height flex row: the cinema fills the
            space (video is the dominant element) and the chat is a narrower fixed side panel. */}
        <div className={cn(isFullscreen ? 'flex min-h-0 flex-1 gap-3' : 'grid gap-4 lg:grid-cols-[1fr_360px]')}>
          <div className={cn(isFullscreen ? 'flex min-h-0 min-w-0 flex-1' : 'flex min-h-0 flex-col gap-4')}>
            {(() => {
              const hallProps = {
                maxSeats,
                participants,
                mySeatNumber,
                fullscreen: isFullscreen,
                onLeave: handleLeave,
              };
              const player = previewQ.isLoading ? (
                <div className="aspect-video w-full animate-pulse rounded-lg bg-white/5" />
              ) : (
                <WatchRoomPlayer url={videoOverride ?? videoUrl} title={title} onLocalAction={syncPlayback} />
              );
              return use3D ? (
                <Suspense fallback={<CinemaHall {...hallProps}>{player}</CinemaHall>}>
                  <CinemaHall3D {...hallProps}>{player}</CinemaHall3D>
                </Suspense>
              ) : (
                <CinemaHall {...hallProps}>{player}</CinemaHall>
              );
            })()}
          </div>

          <div className={cn(isFullscreen ? 'w-[320px] shrink-0' : 'h-[440px] lg:h-full')}>
            <WatchRoomChat messages={chatMessages} onSend={sendChatMessage} disabled={!connected} />
          </div>
        </div>
      </div>
    </div>
  );
}
