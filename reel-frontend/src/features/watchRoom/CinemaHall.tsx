import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import SeatSilhouette from './SeatSilhouette';
import { cn } from '@/utils/cn';
import type { WatchRoomParticipantDto } from '@/types/api';
// Placeholder — replace src/assets/images/cinema-hall-bg.jpg with the real cinema photo. The screen
// + seat-marker coordinates below are % of this image and may need nudging to match a new photo.
import cinemaBg from '@/assets/images/cinema-hall-bg.jpg';

// Where the 16:9 video sits within the background photo (% of the 4:3 room container). The photo's
// screen is cinemascope-wide, so a 16:9 video is fit to the screen's HEIGHT and centred (pillarboxed
// inside the wide screen) — this keeps it fully contained instead of overflowing onto the seats.
const SCREEN_RECT = { top: 14, left: 33, width: 34 } as const;

type MarkerSize = 'xs' | 'sm' | 'md';
interface SeatCoord {
  top: number;
  left: number;
  size: MarkerSize;
}

/**
 * Approximate seat-marker positions over the background photo, ordered front→back so a small room
 * (6 seats) fills the front row and a 12-seat room fills front+middle. Front row is nearest the
 * camera (lower/larger); back row is nearest the screen (higher/smaller). Hardcoded lookup — tune
 * these %s to line up with the actual photo's seats.
 */
const SEAT_COORDS: SeatCoord[] = (() => {
  const rows: Array<{ top: number; size: MarkerSize; left: [number, number] }> = [
    { top: 67, size: 'md', left: [10, 90] }, // front row (seats 0–7)   — nearest camera, largest
    { top: 58, size: 'sm', left: [17, 83] }, // middle row (seats 8–15)
    { top: 50, size: 'xs', left: [25, 75] }, // back row (seats 16–23)  — nearest screen, smallest
  ];
  const out: SeatCoord[] = [];
  for (const row of rows) {
    for (let i = 0; i < 8; i++) {
      const left = row.left[0] + ((row.left[1] - row.left[0]) * i) / 7;
      out.push({ top: row.top, left: Math.round(left * 10) / 10, size: row.size });
    }
  }
  return out;
})();

const isNarrow = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;

// Seat unit dimensions per size. The box frames the theater-chair SVG; the avatar (native
// Avatar size) sits in its upper-middle. `xs` is the compact variant (mobile grid + fullscreen strip).
const SEAT_DIMS = {
  sm: { w: 54, h: 62, avatar: 'sm' as const, aTop: 4, sw: 1.6 },
  xs: { w: 40, h: 46, avatar: 'xs' as const, aTop: 3, sw: 1.8 },
} as const;
type SeatSize = keyof typeof SEAT_DIMS;

/**
 * A front-view theater seat: a tall rounded backrest, two side armrests, and a seat cushion.
 * Empty = dim crimson outline; filled = brighter outline + faint crimson fill, so a seated avatar
 * reads as sitting *in* the chair. Pure SVG (four rects) — cheap at 50 seats, scales with the row.
 */
function ChairSvg({ filled, sw }: { filled: boolean; sw: number }) {
  const stroke = filled ? 'rgba(239,35,60,0.60)' : 'rgba(239,35,60,0.30)';
  const backFill = filled ? 'rgba(239,35,60,0.12)' : 'transparent';
  const partFill = filled ? 'rgba(239,35,60,0.08)' : 'transparent';
  return (
    <svg viewBox="0 0 32 32" className="absolute inset-0 h-full w-full" fill="none" stroke={stroke} strokeWidth={sw} strokeLinejoin="round" aria-hidden>
      <rect x="5.5" y="1.5" width="21" height="22" rx="6.5" fill={backFill} />
      <rect x="1.4" y="13" width="6.2" height="15" rx="3" fill={partFill} />
      <rect x="24.4" y="13" width="6.2" height="15" rx="3" fill={partFill} />
      <rect x="3.5" y="23" width="25" height="8" rx="3.5" fill={partFill} />
    </svg>
  );
}

/**
 * One seat: a persistent chair with the participant's avatar fading/scaling in (person "sits into"
 * the chair) on join and out on leave — the same framer-motion fade as before, now on the seated
 * figure. The avatar keeps its crimson ring/glow (own seat brighter).
 */
function Seat({ participant, isMe, size = 'sm' }: { participant?: WatchRoomParticipantDto; isMe: boolean; size?: SeatSize }) {
  const dim = SEAT_DIMS[size];
  return (
    <div
      className="relative shrink-0"
      style={{ width: dim.w, height: dim.h }}
      title={participant ? `${participant.username}${isMe ? ' (you)' : ''}` : undefined}
    >
      <ChairSvg filled={!!participant} sw={dim.sw} />
      {/* Static centering wrapper; the inner motion element owns the scale/opacity transform. */}
      <div className="absolute left-1/2 -translate-x-1/2" style={{ top: dim.aTop }}>
        <AnimatePresence initial={false}>
          {participant && (
            <motion.div
              key={participant.userId}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.6 }}
              transition={{ duration: 0.22 }}
              className={cn('rounded-full ring-2 ring-reel-red/70 shadow-glow-sm', isMe && 'ring-reel-red')}
            >
              <Avatar name={participant.username} src={participant.avatarUrl} size={dim.avatar} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * A seat marker positioned over the background photo. Empty seats render nothing (the photo's own
 * empty chair shows through). A filled seat shows a generic person silhouette with the crimson
 * ring/glow (brighter for your own seat), fading/scaling in on join and out on leave.
 */
function SeatMarker({ coord, participant, isMe }: { coord: SeatCoord; participant?: WatchRoomParticipantDto; isMe: boolean }) {
  return (
    <div
      className="pointer-events-none absolute z-10"
      style={{ top: `${coord.top}%`, left: `${coord.left}%`, transform: 'translate(-50%, -50%)' }}
      title={participant ? `${participant.username}${isMe ? ' (you)' : ''}` : undefined}
    >
      <AnimatePresence initial={false}>
        {participant && (
          <motion.div
            key={participant.userId}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ duration: 0.22 }}
            className={cn('rounded-full ring-2 ring-reel-red/70 shadow-glow-sm', isMe && 'ring-reel-red')}
          >
            <SeatSilhouette size={coord.size} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Fullscreen-only side-wall/ambient wash (kept subtle behind the enlarged video).
const WALL_STYLE: React.CSSProperties = {
  background: [
    'linear-gradient(100deg, rgba(0,0,0,0.9) 0%, transparent 20%, transparent 80%, rgba(0,0,0,0.9) 100%)',
    'radial-gradient(120% 80% at 50% 0%, rgba(239,35,60,0.06), transparent 55%)',
  ].join(','),
};


// Fullscreen video cap: keeps the screen ≤ ~88vh tall (as a 16:9 box) so it can't overflow the
// column vertically on tall/ultrawide displays, while still filling the width on 16:9 / 16:10 screens.
const FS_VIDEO_CAP: React.CSSProperties = { maxWidth: 'calc(88vh * 16 / 9)' };

/**
 * A stylized cinema hall. The glowing screen frames the real {@link children} (WatchRoomPlayer —
 * left flat/untransformed so the video stays crisp and YouTube iframes don't jank).
 *
 * Two layouts:
 *  - **windowed**: a trapezoid stage floor connects the screen to seats that recede toward it
 *    (per-row `scale` falloff). Flattens to a wrapping grid ≤640px.
 *  - **fullscreen**: a column-filling reflow — the screen grows to fill the whole width (the main
 *    focus) and the seats compress into a thin strip beneath that absorbs any leftover height, so
 *    no space is wasted. The Exit door is dropped for room.
 *
 * Depth is a CSS-only illusion (scale + the trapezoid floor), not a WebGL scene.
 */
export default function CinemaHall({
  maxSeats,
  participants,
  mySeatNumber,
  fullscreen = false,
  onLeave,
  children,
}: {
  maxSeats: number;
  participants: WatchRoomParticipantDto[];
  mySeatNumber: number | null;
  fullscreen?: boolean;
  /** Windowed "Leave" door — same back-navigation as the header arrow. */
  onLeave?: () => void;
  children: ReactNode;
}) {
  // Simplify effects on small screens. Initialised synchronously to avoid a flash.
  const [compact, setCompact] = useState(isNarrow);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const apply = () => setCompact(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // Parallax target (the background photo wrapper); moved directly via ref, no per-frame React state.
  const bgRef = useRef<HTMLDivElement | null>(null);

  const bySeat = useMemo(() => new Map(participants.map((p) => [p.seatNumber, p])), [participants]);
  const filled = participants.length;

  const roomCount = (
    <div className="relative z-10 flex shrink-0 items-center justify-between border-t border-white/5 px-3 py-1.5">
      <span className="text-[10px] font-semibold uppercase tracking-widest text-white/40">In the room</span>
      <span className="font-mono text-[11px] text-white/40">
        {filled} / {maxSeats}
      </span>
    </div>
  );

  /* ------------------------------- fullscreen ------------------------------- */
  if (fullscreen) {
    const allSeats = Array.from({ length: maxSeats }, (_, s) => (
      <Seat key={s} participant={bySeat.get(s)} isMe={mySeatNumber === s} size="xs" />
    ));
    return (
      <div className="relative flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden rounded-xl border border-white/10 bg-noir-100">
        <div className="pointer-events-none absolute inset-0 z-0" style={WALL_STYLE} />

        {/* SCREEN — grows to fill the width; the dominant element in fullscreen. */}
        <div className="relative z-10 mx-auto w-full p-2" style={FS_VIDEO_CAP}>
          <div className="overflow-hidden rounded-lg border border-reel-red/40 bg-black shadow-glow">{children}</div>
        </div>

        {/* floor glow under the screen wall */}
        <div className="pointer-events-none relative z-0 mx-auto -mt-1 h-1.5 w-[46%] rounded-full bg-reel-red/60 blur-[3px]" />

        {/* SEAT STRIP — flex-1 so it absorbs leftover height (no dead black gap). */}
        <div className="relative z-10 flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-3">
          <div className="no-scrollbar flex flex-wrap items-center justify-center gap-2 overflow-y-auto py-1">{allSeats}</div>
        </div>

        {roomCount}
      </div>
    );
  }

  /* -------------------------------- windowed -------------------------------- */
  const viewerLabel = filled === 1 ? '1 person is watching' : `${filled} people are watching`;
  const markerCount = Math.min(maxSeats, SEAT_COORDS.length);

  // Subtle mouse parallax on the background (desktop only). Set on the ref directly — no re-render.
  const onMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (compact || !bgRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 16; // ±8px
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 12; // ±6px
    bgRef.current.style.transform = `translate(${-dx}px, ${-dy}px)`;
  };
  const resetParallax = () => {
    if (bgRef.current) bgRef.current.style.transform = '';
  };

  return (
    <div className="w-full">
      {/* THE ROOM — the cinema photo (4:3, matching the image so seat %s line up), with the video on
          the screen and seated silhouettes on the chairs. Always renders the seat overlay on desktop
          regardless of window height; the compact bottom-bar fallback is width-gated (mobile only). */}
      <div
        className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-black"
        onMouseMove={onMouseMove}
        onMouseLeave={resetParallax}
      >
        {/* Background cinema photo — slow Ken Burns zoom/pan + gentle mouse parallax (desktop). */}
        <div ref={bgRef} className="absolute -inset-6 transition-transform duration-300 ease-out will-change-transform">
          <img src={cinemaBg} alt="" draggable={false} className="h-full w-full animate-kenburns object-cover" />
        </div>
        <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-black/20 via-transparent to-black/35" />

        {/* SCREEN — the real player composited onto the photo's screen (16:9, pillarboxed inside the
            cinemascope screen), with a soft pulsing screen light. */}
        <div className="absolute z-10" style={{ top: `${SCREEN_RECT.top}%`, left: `${SCREEN_RECT.left}%`, width: `${SCREEN_RECT.width}%` }}>
          <div
            className="pointer-events-none absolute -inset-x-[24%] -top-[16%] -bottom-[12%] z-0 animate-screen-flicker"
            style={{ background: 'radial-gradient(60% 70% at 50% 45%, rgba(255,120,85,0.4), rgba(239,45,55,0.13) 55%, transparent 80%)' }}
          />
          <div className="relative z-10 overflow-hidden rounded-[2px] shadow-[0_0_36px_rgba(255,90,70,0.32)]">{children}</div>
        </div>

        {/* SEATED SILHOUETTES over the photo's chairs (desktop). Empty seats show the photo through. */}
        {!compact &&
          SEAT_COORDS.slice(0, markerCount).map((coord, i) => (
            <SeatMarker key={i} coord={coord} participant={bySeat.get(i)} isMe={mySeatNumber === i} />
          ))}
      </div>

      {/* FOOTER STRIP — live count + Leave, below the image so it never covers the seat overlay.
          On mobile it also carries a compact silhouette strip of who's watching. */}
      <div className="mt-2 flex items-center gap-3 rounded-xl border border-white/10 bg-noir-100/60 px-3 py-2 sm:px-4">
        {compact ? (
          <>
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {participants.map((p) => (
                <div key={p.userId} className={cn('shrink-0 rounded-full ring-2 ring-reel-red/70 shadow-glow-sm', mySeatNumber === p.seatNumber && 'ring-reel-red')}>
                  <SeatSilhouette size="xs" />
                </div>
              ))}
            </div>
            <span className="shrink-0 whitespace-nowrap text-[11px] font-medium text-white/70">{viewerLabel}</span>
          </>
        ) : (
          <div className="flex flex-1 items-center gap-1.5 text-sm font-medium text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-reel-red shadow-glow-sm" />
            {viewerLabel}
          </div>
        )}

        <button
          type="button"
          onClick={onLeave}
          className="flex shrink-0 items-center gap-1.5 rounded-full bg-reel-red px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-reel-red/90"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
          Leave
        </button>
      </div>
    </div>
  );
}
