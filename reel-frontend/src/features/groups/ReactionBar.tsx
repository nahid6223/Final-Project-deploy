import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ReactionType, ReactionEmoji, ReactionLabel } from '@/types/enums';
import { cn } from '@/utils/cn';
import type { GetReactionSummaryDto } from '@/types/api';

const ALL: ReactionType[] = [
  ReactionType.Like,
  ReactionType.Love,
  ReactionType.Haha,
  ReactionType.Wow,
  ReactionType.Sad,
  ReactionType.Angry,
];

/**
 * Presentational reaction control shared by posts and comments. The parent owns
 * the summary query + mutation; clicking the current reaction removes it (null),
 * clicking a different one switches to it.
 */
export default function ReactionBar({
  summary,
  onReact,
  pending,
  size = 'md',
}: {
  summary?: GetReactionSummaryDto;
  onReact: (type: ReactionType | null) => void;
  pending?: boolean;
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const mine = summary?.myReaction ?? null;
  const counts = summary?.counts;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const present = counts ? ALL.filter((t) => (counts[t] ?? 0) > 0) : [];
  const total = present.reduce((s, t) => s + (counts![t] ?? 0), 0);

  const pick = (t: ReactionType) => {
    setOpen(false);
    onReact(mine === t ? null : t);
  };

  const btnText = size === 'sm' ? 'text-[12px]' : 'text-[13px]';

  return (
    <div ref={ref} className="relative flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium transition-colors disabled:opacity-50',
          btnText,
          mine !== null
            ? 'bg-reel-red/15 text-white ring-1 ring-reel-red/50'
            : 'text-white/55 ring-1 ring-white/10 hover:text-white hover:ring-white/25',
        )}
      >
        <span className="text-base leading-none">{mine !== null ? ReactionEmoji[mine] : '🙂'}</span>
        {mine !== null ? ReactionLabel[mine] : 'React'}
      </button>

      {present.length > 0 && (
        <span className="flex items-center gap-1 text-xs text-white/45">
          <span className="flex -space-x-1">
            {present.slice(0, 3).map((t) => (
              <span key={t} className="text-sm leading-none">{ReactionEmoji[t]}</span>
            ))}
          </span>
          {total}
        </span>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.95 }}
            transition={{ duration: 0.14 }}
            className="glass absolute bottom-full left-0 z-30 mb-2 flex gap-1 rounded-full p-1.5 shadow-2xl"
          >
            {ALL.map((t) => (
              <button
                key={t}
                type="button"
                title={ReactionLabel[t]}
                onClick={() => pick(t)}
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-white/5',
                  mine === t && 'bg-reel-red/20 ring-1 ring-reel-red/50',
                )}
              >
                {ReactionEmoji[t]}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
