import type { ReactNode } from 'react';

/** Branded empty/zero-data state (used across lists, watchlist, search, etc). */
export default function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-noir-100/40 px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-reel-red/25 bg-reel-red/10 text-reel-red">
        {icon ?? (
          <svg width="24" height="24" viewBox="0 0 24 24" className="fill-current">
            <path d="M4 4h16v4H4V4zm0 6h16v10H4V10zm3 3v4h4v-4H7z" />
          </svg>
        )}
      </div>
      <h3 className="text-lg font-bold text-white">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-white/50">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
