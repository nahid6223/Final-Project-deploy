import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/utils/cn';

export interface DropdownOption {
  /** '' represents the neutral / "all" choice. */
  value: string;
  label: string;
}

/**
 * A single-select filter dropdown used across the Discover filter row: a pill-shaped
 * trigger showing the current selection + a chevron, opening a glass list below.
 * Selecting an option fires `onChange` and closes. The trigger is highlighted red
 * whenever a non-default value is active (i.e. `value` is a non-empty string).
 */
export default function FilterDropdown({
  value,
  options,
  onChange,
  ariaLabel,
  neutral,
}: {
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  ariaLabel?: string;
  /** Controls (e.g. Sort) that always carry a value: never show the "active filter" red state. */
  neutral?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const selected = options.find((o) => o.value === value) ?? options[0];
  const isActive = !neutral && value !== '';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors',
          isActive
            ? 'border-reel-red/60 bg-reel-red/15 text-white shadow-glow-sm'
            : 'border-white/10 bg-white/[0.03] text-white/70 hover:border-white/20 hover:text-white/90',
        )}
      >
        <span className="max-w-[10rem] truncate">{selected?.label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn('shrink-0 opacity-60 transition-transform', open && 'rotate-180')}
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            role="listbox"
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass absolute left-0 z-30 mt-2 max-h-72 w-52 overflow-y-auto rounded-2xl p-1.5 shadow-2xl"
          >
            {options.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'block w-full rounded-lg px-3 py-2 text-left text-sm transition-colors',
                    o.value === value
                      ? 'bg-reel-red/15 text-white'
                      : 'text-white/75 hover:bg-white/5 hover:text-white',
                  )}
                >
                  {o.label}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
