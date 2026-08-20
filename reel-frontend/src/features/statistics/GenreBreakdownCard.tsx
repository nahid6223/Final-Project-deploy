import { motion } from 'framer-motion';
import type { GenreBreakdownItemDto } from '@/types/api';

/** Section 5 — top-genre breakdown as a labelled list of percentage bars. */
export default function GenreBreakdownCard({ items }: { items: GenreBreakdownItemDto[] }) {
  const top = items.slice(0, 6);
  // Each item's percentage is a share of ALL genres, so the top 6 alone fall short of 100%. Fold
  // everything beyond the top 6 into a single "Other" row, sized as the whole-percent complement of the
  // (rounded) top-6 values, so the shown list sums to exactly 100%. Omit it when there's no remainder
  // (≤ 6 distinct genres) — never show "Other · 0%".
  const otherPercentage =
    items.length > top.length ? 100 - top.reduce((sum, g) => sum + Math.round(g.percentage), 0) : 0;
  const rows: Array<{ categoryName: string; percentage: number }> =
    otherPercentage > 0 ? [...top, { categoryName: 'Other', percentage: otherPercentage }] : top;
  const max = Math.max(1, ...rows.map((g) => g.percentage));

  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-noir-100/70 p-6 backdrop-blur-sm">
      <p className="eyebrow mb-1">Taste</p>
      <h3 className="mb-5 text-lg font-bold text-white">Top genres</h3>

      {rows.length === 0 ? (
        <p className="text-sm text-white/45">No genre data for this period yet.</p>
      ) : (
        <ul className="flex flex-col gap-3.5">
          {rows.map((g, i) => (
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
