import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { WrappedStatsDto } from '@/types/api';

function StatTile({
  value,
  label,
  icon,
  index,
}: {
  value: ReactNode;
  label: string;
  icon: ReactNode;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      className="relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-noir-100/70 p-5 backdrop-blur-sm"
    >
      <div className="pointer-events-none absolute -right-12 -top-12 h-28 w-28 rounded-full bg-reel-red/10 blur-3xl" />
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-reel-red/30 bg-reel-red/10 text-reel-red">
        {icon}
      </div>
      <span className="font-display text-4xl font-extrabold tracking-tightest text-white">{value}</span>
      <span className="mt-1 text-sm text-white/55">{label}</span>
    </motion.div>
  );
}

const icons = {
  film: (
    <svg width="20" height="20" viewBox="0 0 24 24" className="fill-current"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm2 2v2h2V6H6zm10 0v2h2V6h-2zM6 16v2h2v-2H6zm10 0v2h2v-2h-2zm-6-9v10l7-5-7-5z" /></svg>
  ),
  series: (
    <svg width="20" height="20" viewBox="0 0 24 24" className="fill-current"><path d="M3 5h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-6l2 2v1H7v-1l2-2H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm7 3v7l6-3.5L10 8z" /></svg>
  ),
  episode: (
    <svg width="20" height="20" viewBox="0 0 24 24" className="fill-current"><path d="M4 6h16v12H4V6zm2 2v8h12V8H6zm2 2h3v4H8v-4z" /></svg>
  ),
  clock: (
    <svg width="20" height="20" viewBox="0 0 24 24" className="fill-current"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10V6h-2v8h6v-2h-4z" /></svg>
  ),
};

/** Section 2 — four overview stat cards, sourced from the stats endpoint. */
export default function OverviewCards({ stats }: { stats: WrappedStatsDto }) {
  const hours = Math.round(stats.totalWatchTimeMinutes / 60);
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile index={0} value={stats.totalFilmsWatched} label="Films watched" icon={icons.film} />
      <StatTile index={1} value={stats.totalSeriesCompleted} label="Series completed" icon={icons.series} />
      <StatTile index={2} value={stats.totalEpisodesWatched} label="Episodes watched" icon={icons.episode} />
      <StatTile
        index={3}
        value={`${hours.toLocaleString()}`}
        label={hours === 1 ? 'Hour watched' : 'Hours watched'}
        icon={icons.clock}
      />
    </div>
  );
}
