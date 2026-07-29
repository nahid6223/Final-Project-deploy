import { cn } from '@/utils/cn';

/**
 * Star rating display / input. When `onChange` is provided it becomes
 * interactive (used in the review composer); otherwise read-only.
 */
export default function RatingStars({
  value,
  max = 5,
  size = 16,
  onChange,
  className,
}: {
  value: number;
  max?: number;
  size?: number;
  onChange?: (v: number) => void;
  className?: string;
}) {
  const interactive = Boolean(onChange);
  return (
    <div className={cn('inline-flex items-center gap-0.5', className)} role={interactive ? 'radiogroup' : undefined}>
      {Array.from({ length: max }).map((_, i) => {
        const filled = i < Math.round(value);
        const Star = (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            className={cn(
              'transition-colors',
              filled ? 'fill-reel-red text-reel-red drop-shadow-[0_0_4px_rgba(239,35,60,0.6)]' : 'fill-white/12 text-white/12',
            )}
          >
            <path d="M12 2l2.9 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14l-5-4.87 7.1-1.01L12 2z" />
          </svg>
        );
        return interactive ? (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1} star${i ? 's' : ''}`}
            onClick={() => onChange!(i + 1)}
            className="transition-transform hover:scale-110"
          >
            {Star}
          </button>
        ) : (
          <span key={i}>{Star}</span>
        );
      })}
    </div>
  );
}
