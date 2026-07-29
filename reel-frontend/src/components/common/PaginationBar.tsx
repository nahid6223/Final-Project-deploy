import { cn } from '@/utils/cn';

/** Server-driven pagination control: prev / page X of Y / next. */
export default function PaginationBar({
  page,
  totalPages,
  onPage,
  className,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
  className?: string;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className={cn('flex items-center justify-center gap-3 pt-2', className)}>
      <Arrow dir="prev" disabled={page <= 1} onClick={() => onPage(page - 1)} />
      <span className="font-mono text-xs uppercase tracking-widest text-white/50">
        Page {page} <span className="text-white/25">/ {totalPages}</span>
      </span>
      <Arrow dir="next" disabled={page >= totalPages} onClick={() => onPage(page + 1)} />
    </div>
  );
}

function Arrow({ dir, disabled, onClick }: { dir: 'prev' | 'next'; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === 'prev' ? 'Previous page' : 'Next page'}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/70 transition-colors',
        disabled ? 'cursor-not-allowed opacity-40' : 'hover:border-reel-red/50 hover:text-white',
      )}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" className={cn('fill-current', dir === 'next' && 'rotate-180')}>
        <path d="M15 18l-6-6 6-6v12z" />
      </svg>
    </button>
  );
}
