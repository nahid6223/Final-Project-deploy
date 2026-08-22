import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { posterUrl } from '@/utils/tmdb';
import { MONTHS_SHORT } from '@/utils/date';
import type { WatchedTitleDto } from '@/types/api';
import { useWatchedOn } from './hooks';

const POP_W = 264;
const POP_MAX_H = 340; // cap for the scrolling title list (and the flip-above estimate)

/** "2026-08-20" → "Aug 20, 2026". */
function prettyDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS_SHORT[(m ?? 1) - 1]} ${d}, ${y}`;
}

/** Small 2:3 poster with a film-reel fallback (episodes fall back to their series poster). */
function Poster({ src }: { src?: string | null }) {
  const resolved = posterUrl(src, 'w342');
  return (
    <div className="h-14 w-[38px] shrink-0 overflow-hidden rounded-md border border-white/10 bg-noir-300">
      {resolved ? (
        <img src={resolved} alt="" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 8h18M3 16h18M8 3v18M16 3v18" />
          </svg>
        </div>
      )}
    </div>
  );
}

function TypeBadge({ label }: { label: string }) {
  return (
    <span className="mt-1 inline-block rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/55">
      {label}
    </span>
  );
}

function Row({ item }: { item: WatchedTitleDto }) {
  return (
    <div className="flex items-start gap-3">
      <Poster src={item.posterUrl} />
      <div className="min-w-0">
        {item.type === 'episode' ? (
          <>
            <p className="truncate text-sm font-semibold text-white">{item.seriesTitle ?? item.title}</p>
            <p className="truncate text-xs text-white/50">
              S{item.seasonNumber}·E{item.episodeNumber} — {item.title}
            </p>
            <TypeBadge label="Episode" />
          </>
        ) : (
          <>
            <p className="truncate text-sm font-semibold text-white">{item.title}</p>
            <TypeBadge label="Film" />
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Popover anchored to a clicked (watched) calendar day, listing the film(s)/episode(s) the user
 * completed that day. Portals to <body> and positions itself (fixed) just below the cell — flipping
 * above when there isn't room — with a full-screen click-catcher to dismiss. Data is fetched lazily
 * via {@link useWatchedOn}. Red Noir glass styling to match the app's other floating surfaces.
 */
export default function WatchedDayPopover({
  date,
  anchor,
  onClose,
}: {
  date: string;
  anchor: DOMRect;
  onClose: () => void;
}) {
  const { data, isLoading } = useWatchedOn(date);

  // Dismiss on Escape, and on PAGE scroll/resize (the captured anchor rect would otherwise go stale).
  // NOTE: the scroll listener must be bubble-phase (capture = false). With capture = true, window also
  // received scroll events from the popover's own inner list (capture traverses window → target even
  // though `scroll` doesn't bubble), so scrolling the list instantly closed the popover — the actual
  // "can't scroll" bug. Bubble-phase only fires for document/window scroll, leaving inner scroll alone.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onClose);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const margin = 8;
  const gap = 6;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.max(margin, Math.min(anchor.left + anchor.width / 2 - POP_W / 2, vw - POP_W - margin));
  const placeAbove = anchor.bottom + gap + POP_MAX_H > vh - margin;
  const vStyle = placeAbove ? { bottom: vh - anchor.top + gap } : { top: anchor.bottom + gap };
  // Cap the SCROLLING list to whatever vertical space is actually available on the chosen side (minus
  // the header + paddings), clamped to a sensible max — so the list reliably scrolls instead of the
  // popover overflowing the viewport, on both tall and short screens.
  const chrome = 58; // date header + the card's vertical padding
  const avail = placeAbove ? anchor.top - gap - margin : vh - margin - (anchor.bottom + gap);
  const listMaxH = Math.max(140, Math.min(POP_MAX_H, avail - chrome));

  return createPortal(
    <>
      {/* click-catcher */}
      <div className="fixed inset-0 z-[59]" onClick={onClose} />
      <motion.div
        initial={{ opacity: 0, y: placeAbove ? 6 : -6, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.15 }}
        className="glass fixed z-[60] flex flex-col rounded-xl border border-white/10 p-3 shadow-lg"
        style={{ left, width: POP_W, ...vStyle }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed header */}
        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-reel-red/80">{prettyDate(date)}</p>
        {/* Scrolling title list — caps at the available viewport space; only this part scrolls. */}
        <div className="space-y-3 overflow-y-auto overscroll-contain pr-1" style={{ maxHeight: listMaxH }}>
          {isLoading ? (
            <p className="py-2 text-sm text-white/40">Loading…</p>
          ) : !data || data.length === 0 ? (
            <p className="py-2 text-sm text-white/40">Nothing recorded for this day.</p>
          ) : (
            data.map((item) => <Row key={`${item.type}-${item.contentId}`} item={item} />)
          )}
        </div>
      </motion.div>
    </>,
    document.body,
  );
}
