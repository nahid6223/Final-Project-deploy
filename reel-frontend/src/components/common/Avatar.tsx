import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';

const sizes = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-sm',
  md: 'h-11 w-11 text-base',
  lg: 'h-16 w-16 text-2xl',
} as const;

/**
 * Circular user/group avatar. The initial-letter is an absolute underlay that
 * shows through whenever the image is missing OR fails to load (backend seed data
 * stores junk like `"string"` for picture URLs), so it always degrades cleanly.
 */
export default function Avatar({
  name,
  src,
  size = 'sm',
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const initial = (name?.trim().charAt(0) || '?').toUpperCase();
  return (
    <div
      className={cn(
        'relative shrink-0 overflow-hidden rounded-full bg-red-sheen ring-1 ring-white/10',
        sizes[size],
        className,
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center font-semibold text-white/90">
        {initial}
      </div>
      {src && (
        <img
          src={posterUrl(src)}
          alt=""
          className="relative h-full w-full object-cover"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}
    </div>
  );
}
