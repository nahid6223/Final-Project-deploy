import { useRef } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';

/**
 * A horizontally-scrolling titled row ("Trending Now", "Popular", …) with
 * left/right scroll controls and a scroll-triggered fade-up reveal.
 */
export default function ContentShelf({
  title,
  eyebrow,
  icon,
  action,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  /** Optional glyph rendered inline just before the title. */
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: 1 | -1) => {
    scroller.current?.scrollBy({ left: dir * 520, behavior: 'smooth' });
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={cn('relative', className)}
    >
      <div className="mb-3 flex items-end justify-between px-1">
        <div>
          {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
          <h2 className="flex items-center gap-2 text-xl font-extrabold text-white sm:text-2xl">
            {icon}
            {title}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {action}
          <div className="hidden gap-1 sm:flex">
            <ShelfArrow dir={-1} onClick={() => scrollBy(-1)} />
            <ShelfArrow dir={1} onClick={() => scrollBy(1)} />
          </div>
        </div>
      </div>

      <div
        ref={scroller}
        className="no-scrollbar flex gap-4 overflow-x-auto scroll-smooth pb-2"
      >
        {children}
      </div>
    </motion.section>
  );
}

function ShelfArrow({ dir, onClick }: { dir: 1 | -1; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir === 1 ? 'Scroll right' : 'Scroll left'}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/60 transition-colors hover:border-reel-red/50 hover:text-white"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" className={cn('fill-current', dir === 1 && 'rotate-180')}>
        <path d="M15 18l-6-6 6-6v12z" />
      </svg>
    </button>
  );
}
