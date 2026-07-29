import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

/** Toggleable filter pill used across Discover / Actors / admin list filters. */
export default function FilterPill({
  active,
  onClick,
  children,
  icon,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors',
        active
          ? 'border-reel-red/60 bg-reel-red/15 text-white shadow-glow-sm'
          : 'border-white/10 bg-white/[0.03] text-white/60 hover:border-white/20 hover:text-white/90',
      )}
    >
      {icon}
      {children}
    </motion.button>
  );
}
