import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface NavItem {
  key: string;
  label: string;
  icon?: ReactNode;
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
 * Floating, pill-shaped glassmorphic navbar with a shared-layout animated
 * active indicator (framer-motion `layoutId`). Fixed to the top of the page;
 * pair with a top-of-page gradient blur beneath it in the layout.
 */
export default function GlassNavbar({
  items,
  activeKey,
  onSelect,
  brand,
  right,
  className,
}: GlassNavbarProps) {
  return (
    <div className={cn('fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4', className)}>
      {/* soft gradient blur bleeding down from the top edge */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-noir-0/80 to-transparent backdrop-blur-[2px]" />

      <nav className="glass relative flex items-center gap-1 rounded-full px-2 py-2 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.9)]">
        {brand && <div className="px-3 pr-4">{brand}</div>}

        <ul className="flex items-center gap-0.5">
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
                </button>
              </li>
            );
          })}
        </ul>

        {right && <div className="ml-1 flex items-center gap-2 pl-1 pr-1">{right}</div>}
      </nav>
    </div>
  );
}
