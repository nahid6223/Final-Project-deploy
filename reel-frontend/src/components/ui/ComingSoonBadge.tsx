import { cn } from '@/utils/cn';
import { formatShortDate } from '@/utils/date';

/**
 * Crimson "Coming Soon · {date}" pill shown on regular film/series cards whose
 * content hasn't been released yet — it takes the place of the usual hover
 * quick-action, signalling the title can't be watched/reviewed yet.
 */
export default function ComingSoonBadge({
  releaseDate,
  className,
}: {
  releaseDate: string;
  className?: string;
}) {
  const date = formatShortDate(releaseDate);
  return (
    <span
      className={cn(
        'pointer-events-none inline-flex items-center whitespace-nowrap rounded-full bg-reel-red px-2.5 py-1 text-[11px] font-bold text-white shadow-md',
        className,
      )}
    >
      Coming Soon{date && ` · ${date}`}
    </span>
  );
}
