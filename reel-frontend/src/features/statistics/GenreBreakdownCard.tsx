import { motion } from 'framer-motion';
import type { GenreBreakdownItemDto } from '@/types/api';

/** Section 5 — top-genre breakdown as a labelled list of percentage bars. */
export default function GenreBreakdownCard({ items }: { items: GenreBreakdownItemDto[] }) {
  const top = items.slice(0, 6);
  const max = Math.max(1, ...top.map((g) => g.percentage));

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-noir-100/70 p-6 backdrop-blur-sm">
      <p className="eyebrow mb-1">Taste</p>
      <h3 className="mb-5 text-lg font-bold text-white">Top genres</h3>

      {top.length === 0 ? (
        <p className="text-sm text-white/45">No genre data for this period yet.</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {top.map((g, i) => (
            <li key={g.categoryName}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-sm font-medium text-white/85">{g.categoryName}</span>
                <span className="font-mono text-xs text-white/50">{g.percentage.toFixed(0)}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${(g.percentage / max) * 100}%` }}
                  transition={{ duration: 0.6, delay: i * 0.06, ease: 'easeOut' }}
                  className="h-full rounded-full bg-reel-red shadow-glow-sm"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
