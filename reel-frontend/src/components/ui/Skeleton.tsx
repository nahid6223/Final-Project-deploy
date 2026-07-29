import { cn } from '@/utils/cn';

/**
 * Shimmering skeleton loader (not a spinner) — the cinematic loading state.
 * Compose these into poster/shelf/card placeholders.
 */
export default function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl bg-noir-300/80',
        'after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer',
        'after:bg-gradient-to-r after:from-transparent after:via-white/[0.07] after:to-transparent',
        className,
      )}
    />
  );
}

export function PosterSkeleton() {
  return (
    <div className="w-[160px] shrink-0 space-y-2">
      <Skeleton className="aspect-[2/3] w-full" />
      <Skeleton className="h-3 w-4/5" />
      <Skeleton className="h-3 w-2/5" />
    </div>
  );
}

export function ShelfSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="flex gap-4 overflow-hidden">
      {Array.from({ length: count }).map((_, i) => (
        <PosterSkeleton key={i} />
      ))}
    </div>
  );
}
