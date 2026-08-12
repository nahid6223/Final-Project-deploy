import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface NavItem {
  key: string;
  label: string;
  icon?: ReactNode;
  /** Show a small red notification dot on this item (e.g. Tasks has a claimable reward). */
  dot?: boolean;
}

interface GlassNavbarProps {
  items: NavItem[];
  activeKey: string;
  onSelect: (key: string) => void;
  brand?: ReactNode;
  right?: ReactNode;
  className?: string;
}

/**
 * Floating, pill-shaped glassmorphic navbar with a shared-layout animated active
 * indicator (framer-motion `layoutId`). On desktop (md+) the nav links sit inline;
 * below md they collapse into a hamburger that opens a dropdown, so the pill never
 * overflows on mobile.
 */
export default function GlassNavbar({
  items,
  activeKey,
  onSelect,
  brand,
  right,
  className,
}: GlassNavbarProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div className={cn('fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4', className)}>
      {/* soft gradient blur bleeding down from the top edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-noir-0/80 to-transparent backdrop-blur-[2px]" />

      <div ref={ref} className="relative max-w-full">
        <nav className="glass relative flex items-center gap-1 rounded-full px-2 py-2 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.9)]">
          {brand && <div className="px-3 md:pr-4">{brand}</div>}

          {/* hamburger (mobile only) */}
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={open}
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/5 hover:text-white md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {open ? <path d="M18 6L6 18M6 6l12 12" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
            </svg>
          </button>

          {/* inline nav links (desktop) */}
          <ul className="hidden items-center gap-0.5 md:flex">
            {items.map((item) => {
              const active = item.key === activeKey;
              return (
                <li key={item.key}>
                  <button
                    onClick={() => onSelect(item.key)}
                    className={cn(
                      'relative flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-colors',
                      active ? 'text-white' : 'text-white/55 hover:text-white/85',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-indicator"
                        className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      />
                    )}
                    {item.icon && <span className="relative z-10">{item.icon}</span>}
                    <span className="relative z-10">{item.label}</span>
                    {item.dot && (
                      <span className="absolute right-1.5 top-1 z-20 h-2 w-2 rounded-full bg-reel-red shadow-[0_0_6px_rgba(239,35,60,0.85)]" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {right && <div className="ml-1 flex items-center gap-2 pl-1 pr-1">{right}</div>}
        </nav>

        {/* mobile dropdown menu */}
        <AnimatePresence>
          {open && (
            <motion.ul
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="glass absolute left-0 top-full mt-2 w-56 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl p-1.5 shadow-2xl md:hidden"
            >
              {items.map((item) => {
                const active = item.key === activeKey;
                return (
                  <li key={item.key}>
                    <button
                      onClick={() => {
                        onSelect(item.key);
                        setOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                        active ? 'bg-reel-red/15 text-white ring-1 ring-reel-red/40' : 'text-white/75 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      {item.icon && <span>{item.icon}</span>}
                      {item.label}
                      {item.dot && <span className="ml-auto h-2 w-2 shrink-0 rounded-full bg-reel-red" />}
                    </button>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
