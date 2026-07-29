import { cn } from '@/utils/cn';

/** Thin red progress bar with a soft glow — used on Continue Watching cards. */
export default function ProgressBar({
  value,
  className,
}: {
  value: number; // 0..100
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('h-1 w-full overflow-hidden rounded-full bg-white/10', className)}>
      <div
        className="h-full rounded-full bg-reel-red shadow-glow-sm transition-[width] duration-500"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}
