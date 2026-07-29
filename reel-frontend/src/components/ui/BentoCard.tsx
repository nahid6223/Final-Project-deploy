import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

/**
 * Feature/module tile for bento-grid layouts (asymmetric: one large hero card +
 * supporting smaller cards). Glass surface, hairline border, red glow on hover.
 * Use `span` on a parent grid to size (e.g. col-span-2 row-span-2 for the hero).
 */
export default function BentoCard({
  title,
  description,
  icon,
  eyebrow,
  media,
  children,
  onClick,
  className,
}: {
  title?: string;
  description?: string;
  icon?: ReactNode;
  eyebrow?: string;
  media?: ReactNode;
  children?: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-noir-100/70 p-6',
        'backdrop-blur-sm transition-colors duration-300 hover:border-reel-red/40',
        'hover:shadow-[0_20px_60px_-24px_rgba(239,35,60,0.45)]',
        onClick && 'cursor-pointer',
        className,
      )}
    >
      {/* corner glow */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-reel-red/10 blur-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

      {media && <div className="relative mb-4">{media}</div>}

      {icon && (
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl border border-reel-red/30 bg-reel-red/10 text-reel-red">
          {icon}
        </div>
      )}

      {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
      {title && <h3 className="text-lg font-bold text-white">{title}</h3>}
      {description && <p className="mt-1.5 text-sm leading-relaxed text-white/55">{description}</p>}
      {children}
    </motion.div>
  );
}
