import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Avatar from '@/components/common/Avatar';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import type { WrappedStatsDto } from '@/types/api';

function Card({
  eyebrow,
  title,
  children,
  onClick,
  index,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  onClick?: () => void;
  index: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.05 }}
      onClick={onClick}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-noir-100/70 p-5 backdrop-blur-sm transition-colors',
        onClick && 'cursor-pointer hover:border-reel-red/40 hover:shadow-[0_20px_60px_-24px_rgba(239,35,60,0.45)]',
      )}
    >
      <p className="eyebrow mb-1">{eyebrow}</p>
      <h3 className="mb-4 text-lg font-bold text-white">{title}</h3>
      {children}
    </motion.div>
  );
}

const Empty = () => <p className="text-sm text-white/40">Nothing for this period yet.</p>;

const GlobeIcon = () => (
  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-reel-red/25 bg-reel-red/10 text-reel-red">
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.8 5.7 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.7-3.8-9S9.5 5.5 12 3z" />
    </svg>
  </div>
);


/** Section 5 — top actor, most-watched country, rating style, and streak/points cards. */
export default function HighlightsGrid({ stats }: { stats: WrappedStatsDto }) {
  const navigate = useNavigate();
  const { topActor, mostWatchedCountry: country, ratingStyle: rating } = stats;

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Top actor — navigates to the actor detail page */}
      <Card
        index={0}
        eyebrow="Most seen"
        title="Top actor"
        onClick={topActor ? () => navigate(paths.actor(topActor.actorId)) : undefined}
      >
        {topActor ? (
          <div className="flex items-center gap-4">
            <Avatar name={topActor.fullName} src={topActor.photoUrl} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-white">{topActor.fullName}</p>
              <p className="text-sm text-white/50">
                {topActor.appearanceCount} {topActor.appearanceCount === 1 ? 'title' : 'titles'} watched
              </p>
            </div>
          </div>
        ) : (
          <Empty />
        )}
      </Card>

      {/* Most-watched country */}
      <Card index={1} eyebrow="Around the world" title="Top country">
        {country ? (
          <div className="flex items-center gap-4">
            <GlobeIcon />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-white">{country.countryName}</p>
              <p className="text-sm text-white/50">
                {country.count} {country.count === 1 ? 'title' : 'titles'} watched
              </p>
            </div>
          </div>
        ) : (
          <Empty />
        )}
      </Card>

      {/* Rating style — the user's own average */}
      <Card index={2} eyebrow="How you rate" title="Rating style">
        {rating && rating.userAverageRating != null ? (
          <div className="flex items-baseline gap-2">
            <span className="font-display text-4xl font-extrabold tracking-tightest text-white">
              <span className="text-reel-red">★</span>
              {rating.userAverageRating.toFixed(1)}
            </span>
            <span className="text-sm text-white/50">· Your average</span>
          </div>
        ) : (
          <Empty />
        )}
      </Card>

      {/* Streak + points */}
      <Card index={3} eyebrow="Momentum" title="Streak & points">
        <div className="flex items-center gap-6">
          <div>
            <span className="font-display text-3xl font-extrabold tracking-tightest text-white">
              {stats.longestStreak}
            </span>
            <p className="text-sm text-white/50">Longest streak</p>
          </div>
          <div className="h-10 w-px bg-white/10" />
          <div>
            <span className="font-display text-3xl font-extrabold tracking-tightest text-white">
              {stats.pointsEarnedInPeriod.toLocaleString()}
            </span>
            <p className="text-sm text-white/50">Points</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
