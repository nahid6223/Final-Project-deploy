import { cn } from '@/utils/cn';

/** Inline banner for form-level error / success messages. */
export default function FormMessage({
  kind = 'error',
  children,
}: {
  kind?: 'error' | 'success';
  children: React.ReactNode;
}) {
  if (!children) return null;
  return (
    <div
      className={cn(
        'rounded-xl border px-3.5 py-2.5 text-sm',
        kind === 'error'
          ? 'border-reel-red/40 bg-reel-red/10 text-reel-red-soft'
          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
      )}
    >
      {children}
    </div>
  );
}
