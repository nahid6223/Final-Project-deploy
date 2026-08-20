import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import Avatar from '@/components/common/Avatar';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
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

/** Small poster thumbnail (2:3) with a film-reel fallback — matches the "Top actor" avatar footprint. */
const PosterThumb = ({ src, title }: { src?: string | null; title: string }) => {
  const resolved = posterUrl(src, 'w342');
  return (
    <div className="h-16 w-[46px] shrink-0 overflow-hidden rounded-lg border border-white/10 bg-noir-300">
      {resolved ? (
        <img src={resolved} alt={title} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/20">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <path d="M3 8h18M3 16h18M8 3v18M16 3v18" />
          </svg>
        </div>
      )}
    </div>
  );
};


/** Section 5 — top actor, most-watched country, most-rewatched title, and most-active-day cards. */
export default function HighlightsGrid({ stats }: { stats: WrappedStatsDto }) {
  const navigate = useNavigate();
  const { topActor, mostWatchedCountry: country, mostRewatched: rewatched, mostActiveDay: activeDay } = stats;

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

      {/* Most rewatched — the title you keep coming back to ("On repeat") */}
      <Card index={2} eyebrow="On repeat" title="Most rewatched">
        {rewatched ? (
          <div className="flex items-center gap-4">
            <PosterThumb src={rewatched.posterUrl} title={rewatched.title} />
            <div className="min-w-0">
              <p className="truncate text-base font-semibold text-white">{rewatched.title}</p>
              <p className="text-sm text-white/50">Watched {rewatched.watchCount} times</p>
            </div>
          </div>
        ) : (
          <p className="text-sm text-white/40">No rewatches yet</p>
        )}
      </Card>

      {/* Most active day — the weekday you watch on most */}
      <Card index={3} eyebrow="Your rhythm" title="Most active day">
        {activeDay ? (
          <div>
            <span className="font-display text-4xl font-extrabold tracking-tightest text-white">
              {activeDay.dayName}
            </span>
            <p className="mt-1 text-sm text-white/50">
              {Math.round(activeDay.percentage)}% of your watching · {activeDay.count}{' '}
              {activeDay.count === 1 ? 'title' : 'titles'}
            </p>
          </div>
        ) : (
          <Empty />
        )}
      </Card>
    </div>
  );
}
