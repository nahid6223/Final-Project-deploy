import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import type { StatsScope } from '@/types/api';

const OPTIONS: { key: StatsScope; label: string }[] = [
  { key: 'week', label: 'This Week' },
  { key: 'month', label: 'This Month' },
  { key: 'year', label: 'This Year' },
  { key: 'lifetime', label: 'All Time' },
];

/** Segmented period switch (This Week / Month / Year / All Time) driving the whole page's scope.
 *  max-w-full + no-scrollbar overflow lets the four pills scroll gracefully on very narrow phones
 *  instead of overflowing the page; padding tightens below sm to help them fit without scrolling. */
export default function PeriodToggle({
  value,
  onChange,
}: {
  value: StatsScope;
  onChange: (scope: StatsScope) => void;
}) {
  return (
    <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-full border border-white/10 bg-noir-100/60 p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'relative shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors sm:px-5',
            value === o.key ? 'text-white' : 'text-white/55 hover:text-white/85',
          )}
        >
          {value === o.key && (
            <motion.span
              layoutId="stats-period"
              className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            />
          )}
          <span className="relative z-10">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
