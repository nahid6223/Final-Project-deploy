import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/utils/cn';

const OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Compact "Watched N×" selector shown once an item is marked watched. Selecting a
 * number REPLACES the stored WatchCount (the backend does not accumulate).
 */
export default function WatchCountDropdown({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (n: number) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <span className="mr-2 text-xs uppercase tracking-widest text-white/40">Times watched</span>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-white/90 transition-colors hover:border-white/30',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        {value}×
        <svg width="12" height="12" viewBox="0 0 24 24" className={cn('fill-current transition-transform', open && 'rotate-180')}>
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* click-away */}
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.ul
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="absolute bottom-full left-0 z-20 mb-2 max-h-56 w-24 overflow-y-auto rounded-xl border border-white/10 bg-noir-100/95 p-1 shadow-xl backdrop-blur"
            >
              {OPTIONS.map((n) => (
                <li key={n}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(n);
                      setOpen(false);
                    }}
                    className={cn(
                      'block w-full rounded-lg px-3 py-1.5 text-left text-sm transition-colors hover:bg-white/10',
                      n === value ? 'text-reel-red' : 'text-white/80',
                    )}
                  >
                    {n}×
                  </button>
                </li>
              ))}
            </motion.ul>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
