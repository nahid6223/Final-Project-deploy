import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type { UserListSummaryDto } from '@/types/api';
import { useMyLists } from './hooks';
import CreateListModal from './CreateListModal';

/** The "Create List" pill — styled to match the Watchlist tab pills (subtle border,
 *  dark bg, same height/padding/typography). Reused by the tab row and the section header. */
export function CreateListButton({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-full border border-white/10 bg-noir-100/60 px-5 py-2 text-sm font-medium text-white/70 transition-colors hover:border-white/20 hover:text-white focus:outline-none',
        className,
      )}
    >
      Create List
    </button>
  );
}

function ListCard({ list, onOpen }: { list: UserListSummaryDto; onOpen: () => void }) {
  const cover = posterUrl(list.coverImageUrl);
  return (
    <motion.button
      whileHover={{ y: -5 }}
      transition={{ type: 'spring', stiffness: 300, damping: 24 }}
      onClick={onOpen}
      className="group text-left focus:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 bg-noir-200 transition-colors duration-300 group-hover:border-reel-red/50 group-hover:shadow-[0_16px_50px_-16px_rgba(239,35,60,0.5)]">
        {cover ? (
          <img src={cover} alt={list.name} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 p-3">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/15"><path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" /></svg>
            <span className="mt-2 line-clamp-2 text-center text-[11px] text-white/40">{list.name}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/0 to-black/0 opacity-80" />
        <div className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" /></svg>
          {list.itemCount}
        </div>
      </div>
      <div className="mt-2 px-0.5">
        <p className="truncate text-sm font-medium text-white/90">{list.name}</p>
        <p className="truncate text-xs text-white/45">{list.itemCount} item{list.itemCount === 1 ? '' : 's'}</p>
      </div>
    </motion.button>
  );
}

/**
 * The owner's "My Lists" grid. The "Create List" trigger is CONTROLLED by the parent
 * (`createOpen`/`onCreateOpenChange`) so the Watchlist page can place the button up in
 * the tab row. When `showTitle`, this renders its own title + button header; when
 * embedded (`showTitle={false}`), it renders no header — the button lives in the tab row.
 */
export default function MyListsSection({
  showTitle = true,
  createOpen,
  onCreateOpenChange,
}: {
  showTitle?: boolean;
  createOpen: boolean;
  onCreateOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const { data, isLoading } = useMyLists();

  const lists = data ?? [];

  return (
    <section className={showTitle ? 'mt-14' : ''}>
      {showTitle && (
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="font-display text-3xl font-extrabold tracking-tightest text-white">My Lists</h2>
          <CreateListButton onClick={() => onCreateOpenChange(true)} />
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => <PosterSkeleton key={i} />)}
        </div>
      ) : lists.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-noir-100/40 px-6 py-12 text-center">
          <p className="text-sm text-white/60">You haven’t created any lists yet.</p>
          <p className="mt-1 text-xs text-white/35">Build your own collections of films &amp; series and share them by link.</p>
          <div className="mt-4 flex justify-center">
            <ShinyButton size="sm" onClick={() => onCreateOpenChange(true)}>Create your first list</ShinyButton>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {lists.map((l) => (
            <ListCard key={l.id} list={l} onOpen={() => navigate(paths.list(l.id))} />
          ))}
        </div>
      )}

      <CreateListModal open={createOpen} onClose={() => onCreateOpenChange(false)} onCreated={(l) => navigate(paths.list(l.id))} />
    </section>
  );
}
