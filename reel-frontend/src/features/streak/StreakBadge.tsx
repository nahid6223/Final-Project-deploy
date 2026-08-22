import { useNavigate } from 'react-router-dom';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import { useStreakStatus } from './hooks';

/** Solid flame (Heroicons "fire"), tinted via currentColor to match the navbar's SVG icon set. */
function FlameIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M12.963 2.286a.75.75 0 0 0-1.071-.136 9.742 9.742 0 0 0-3.539 6.177A7.547 7.547 0 0 1 6.648 6.61a.75.75 0 0 0-1.152-.082A9 9 0 1 0 15.68 4.534a7.46 7.46 0 0 1-2.717-2.248ZM15.75 14.25a3.75 3.75 0 1 1-7.313-1.172c.628.465 1.35.81 2.133 1a5.99 5.99 0 0 1 1.925-3.547 3.75 3.75 0 0 1 3.255 3.718Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/**
 * Compact navbar streak indicator: a warm flame + the current streak count, sitting next to the
 * profile avatar. Reuses the shared {@link useStreakStatus} hook (['streak-status'] query, same as the
 * /streak page — no duplicate fetch), and clicking it jumps to /streak. Hidden entirely when the streak
 * is 0 so a new/lapsed user's navbar stays clean. Rendered only inside the authed navbar branch.
 */
export default function StreakBadge({ className }: { className?: string }) {
  const navigate = useNavigate();
  const { data } = useStreakStatus();
  const current = data?.currentStreak ?? 0;

  if (current <= 0) return null;

  return (
    <button
      type="button"
      onClick={() => navigate(paths.streak)}
      title={`${current}-day streak — open Streak`}
      aria-label={`${current} day streak — open Streak page`}
      className={cn(
        'flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-2.5 py-1.5 text-sm font-semibold text-orange-300 transition-colors hover:border-orange-500/50 hover:text-orange-200',
        className,
      )}
    >
      <FlameIcon className="h-4 w-4 shrink-0" />
      <span className="tabular-nums">{current}</span>
    </button>
  );
}
