import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import type { StatsScope } from '@/types/api';

const OPTIONS: { key: StatsScope; label: string }[] = [
  { key: 'year', label: 'This Year' },
  { key: 'lifetime', label: 'All Time' },
];

/** Segmented "This Year" / "All Time" switch driving the whole page's scope. */
export default function PeriodToggle({
  value,
  onChange,
}: {
  value: StatsScope;
  onChange: (scope: StatsScope) => void;
}) {
  return (
    <div className="inline-flex rounded-full border border-white/10 bg-noir-100/60 p-1">
      {OPTIONS.map((o) => (
        <button
          key={o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            'relative rounded-full px-5 py-2 text-sm font-medium transition-colors',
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
