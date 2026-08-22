import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { ShinyButton } from '@/components/ui';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import { useStreakStatus, useWatchDates } from './hooks';
import WatchedDayPopover from './WatchedDayPopover';

const MILESTONES = [
  { days: 7, label: 'One week', icon: '🔥' },
  { days: 30, label: 'One month', icon: '⭐' },
  { days: 100, label: 'Century', icon: '🏆' },
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
// Monday-start week, matching the app's ISO week convention (see StatisticsService.ResolveRange).
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const pad = (n: number) => String(n).padStart(2, '0');
/** yyyy-MM-dd for a UTC calendar day — matches the backend's watch-dates format exactly. */
const ymd = (year: number, month0: number, day: number) => `${year}-${pad(month0 + 1)}-${pad(day)}`;

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('rounded-2xl border border-white/10 bg-noir-100/70 p-5 backdrop-blur-sm', className)}>
      {children}
    </div>
  );
}

export default function StreakPage() {
  const navigate = useNavigate();
  const { data: status, isLoading, isError } = useStreakStatus();

  // Selected calendar month (UTC), defaulting to the current UTC month.
  const nowUtc = useMemo(() => new Date(), []);
  const todayStr = ymd(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate());
  const [view, setView] = useState(() => ({ year: nowUtc.getUTCFullYear(), month: nowUtc.getUTCMonth() }));
  const isCurrentMonth = view.year === nowUtc.getUTCFullYear() && view.month === nowUtc.getUTCMonth();
  // Clicking a lit day opens a popover (anchored to that cell) listing what was watched that day.
  const [dayPopover, setDayPopover] = useState<{ date: string; anchor: DOMRect } | null>(null);

  const daysInMonth = new Date(Date.UTC(view.year, view.month + 1, 0)).getUTCDate();
  // Fetch exactly the selected month's watched dates (both bounds inclusive).
  const { data: watchDates } = useWatchDates(ymd(view.year, view.month, 1), ymd(view.year, view.month, daysInMonth));
  const watchedSet = useMemo(() => new Set(watchDates ?? []), [watchDates]);

  // Month grid cells: Monday-start, with leading/trailing blanks (null) to keep weeks aligned.
  const cells = useMemo(() => {
    const firstWeekday = (new Date(Date.UTC(view.year, view.month, 1)).getUTCDay() + 6) % 7; // Mon=0 … Sun=6
    const out: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(d);
    while (out.length % 7 !== 0) out.push(null);
    return out;
  }, [view.year, view.month, daysInMonth]);

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const t = v.year * 12 + v.month + delta;
      return { year: Math.floor(t / 12), month: ((t % 12) + 12) % 12 };
    });

  const current = status?.currentStreak ?? 0;
  const longest = status?.longestStreak ?? 0;
  const hasFreeze = status?.hasStreakFreeze ?? false;
  // Derived from the streak status (not the calendar), so it stays correct while browsing past months.
  const watchedToday = (status?.lastWatchDate ?? '').slice(0, 10) === todayStr;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10"
    >
      <p className="eyebrow mb-2">Daily habit</p>
      <h1 className="mb-8 font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Streak</h1>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-white/5" />
      ) : isError || !status ? (
        <Card>
          <p className="text-sm text-white/50">Couldn’t load your streak. Please try again.</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* Hero — current streak */}
          <Card className="relative overflow-hidden p-8 text-center sm:p-10">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60"
              style={{ background: 'radial-gradient(60% 100% at 50% 0%, rgba(239,35,60,0.18), transparent 70%)' }}
            />
            {current > 0 ? (
              <div className="relative">
                <div className="mb-1 text-5xl sm:text-6xl">🔥</div>
                <div className="font-display text-7xl font-extrabold leading-none tracking-tightest text-white sm:text-8xl">
                  {current}
                </div>
                <p className="mt-2 text-lg font-semibold text-white/80">
                  day{current === 1 ? '' : 's'} in a row
                </p>
                <p className="mt-1 text-sm text-white/45">
                  {watchedToday
                    ? 'You’ve watched today — streak safe. 🎬'
                    : 'Watch something today to keep it alive.'}
                </p>
              </div>
            ) : (
              <div className="relative">
                <div className="mb-2 text-5xl opacity-40 sm:text-6xl grayscale">🔥</div>
                <div className="font-display text-4xl font-extrabold tracking-tightest text-white/80 sm:text-5xl">
                  No active streak
                </div>
                <p className="mt-3 text-sm text-white/45">
                  Finish a film or episode today to start a new streak.
                </p>
              </div>
            )}
          </Card>

          {/* Longest + Freeze */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card>
              <p className="eyebrow mb-1">All-time record</p>
              <h3 className="mb-4 text-lg font-bold text-white">Longest streak</h3>
              <div className="flex items-baseline gap-2">
                <span className="font-display text-4xl font-extrabold tracking-tightest text-white">{longest}</span>
                <span className="text-sm text-white/50">day{longest === 1 ? '' : 's'}</span>
              </div>
            </Card>

            <Card className="flex flex-col">
              <p className="eyebrow mb-1">Safety net</p>
              <h3 className="mb-4 text-lg font-bold text-white">Streak Freeze</h3>
              <div className="flex items-center gap-3">
                <span className={cn('text-3xl', !hasFreeze && 'opacity-40 grayscale')}>❄️</span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-white">
                    {hasFreeze ? '1 freeze available' : 'No freeze available'}
                  </p>
                  <p className="text-sm text-white/50">
                    {hasFreeze ? 'Covers one missed day automatically.' : 'Buy one so a missed day won’t break your streak.'}
                  </p>
                </div>
              </div>
              {!hasFreeze && (
                <div className="mt-4">
                  <ShinyButton variant="ghost" size="sm" onClick={() => navigate(paths.store)}>
                    Get a Streak Freeze
                  </ShinyButton>
                </div>
              )}
            </Card>
          </div>

          {/* Calendar month */}
          <Card>
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow mb-1">Your rhythm</p>
                <h3 className="text-lg font-bold text-white">
                  {MONTH_NAMES[view.month]} {view.year}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <span className="mr-1 hidden items-center gap-1.5 text-[11px] text-white/40 sm:flex">
                  <span className="h-3 w-3 rounded bg-reel-red shadow-glow-sm" /> Watched
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/60 transition-colors hover:border-white/30 hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  disabled={isCurrentMonth}
                  aria-label="Next month"
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/60 transition-colors',
                    isCurrentMonth ? 'cursor-not-allowed opacity-30' : 'hover:border-white/30 hover:text-white',
                  )}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Full-width 7-column grid (equal fr columns) so cells widen to fill the card, while a
                fixed short height keeps them compact vertically (no leftover space on the right). */}
            {/* Weekday column labels (Mon–Sun) */}
            <div className="mb-1 grid w-full grid-cols-7 gap-1.5">
              {WEEKDAYS.map((w) => (
                <div key={w} className="text-center font-mono text-[9px] uppercase tracking-wide text-white/30">
                  {w}
                </div>
              ))}
            </div>

            {/* Day cells — leading/trailing blanks keep the week columns aligned */}
            <div className="grid w-full grid-cols-7 gap-1.5">
              {cells.map((d, i) => {
                if (d === null) return <div key={`blank-${i}`} className="h-10" />;
                const iso = ymd(view.year, view.month, d);
                const watched = watchedSet.has(iso);
                const isToday = iso === todayStr;
                return (
                  <div
                    key={iso}
                    title={`${iso}${watched ? ' · watched — click to see titles' : ''}`}
                    role={watched ? 'button' : undefined}
                    onClick={
                      watched
                        ? (e) => setDayPopover({ date: iso, anchor: e.currentTarget.getBoundingClientRect() })
                        : undefined
                    }
                    className={cn(
                      'flex h-10 items-center justify-center rounded text-[10px] font-mono leading-none transition-colors',
                      watched
                        ? 'cursor-pointer bg-reel-red text-white shadow-glow-sm hover:brightness-110'
                        : 'bg-white/[0.05] text-white/30',
                      isToday && 'ring-1 ring-white/60',
                    )}
                  >
                    {d}
                  </div>
                );
              })}
            </div>

            {dayPopover && (
              <WatchedDayPopover
                date={dayPopover.date}
                anchor={dayPopover.anchor}
                onClose={() => setDayPopover(null)}
              />
            )}
          </Card>

          {/* Milestones */}
          <Card>
            <p className="eyebrow mb-1">Milestones</p>
            <h3 className="mb-4 text-lg font-bold text-white">Badges</h3>
            <div className="grid grid-cols-3 gap-3">
              {MILESTONES.map((m) => {
                const achieved = longest >= m.days;
                return (
                  <div
                    key={m.days}
                    className={cn(
                      'flex flex-col items-center gap-1 rounded-xl border p-4 text-center transition-colors',
                      achieved
                        ? 'border-reel-red/40 bg-reel-red/[0.08]'
                        : 'border-white/10 bg-white/[0.02]',
                    )}
                  >
                    <span className={cn('text-3xl', !achieved && 'opacity-30 grayscale')}>{m.icon}</span>
                    <span className={cn('font-display text-xl font-extrabold tracking-tightest', achieved ? 'text-white' : 'text-white/40')}>
                      {m.days}
                    </span>
                    <span className={cn('text-[11px] uppercase tracking-widest', achieved ? 'text-reel-red-soft' : 'text-white/30')}>
                      {achieved ? m.label : 'Locked'}
                    </span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}
    </motion.div>
  );
}
