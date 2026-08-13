import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import { useContentModal } from '@/components/content/ContentModalContext';
import type { SearchType } from '@/api/services/search';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type {
  ActorSearchItemDto,
  FilmSearchItemDto,
  GroupSearchItemDto,
  SeriesSearchItemDto,
  UserSearchItemDto,
} from '@/types/api';
import { useCategorySearchInfinite, useDebouncedValue } from './hooks';

type AnySearchItem =
  | FilmSearchItemDto
  | SeriesSearchItemDto
  | ActorSearchItemDto
  | GroupSearchItemDto
  | UserSearchItemDto;

const CATEGORIES: { key: SearchType; label: string }[] = [
  { key: 'Film', label: 'Films' },
  { key: 'Series', label: 'Series' },
  { key: 'Actor', label: 'Actors' },
  { key: 'Group', label: 'Groups' },
  { key: 'User', label: 'People' },
];

function PosterThumb({ url, title }: { url?: string | null; title: string }) {
  const src = posterUrl(url);
  return (
    <div className="h-[72px] w-12 shrink-0 overflow-hidden rounded-md bg-noir-200">
      {src ? (
        <img src={src} alt={title} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 text-[9px] font-extrabold text-white/20">
          REEL
        </div>
      )}
    </div>
  );
}

function Row({ thumb, title, subtitle, onClick }: { thumb: ReactNode; title: string; subtitle?: string; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors',
        onClick ? 'hover:bg-white/5' : 'cursor-default',
      )}
    >
      {thumb}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-white/90">{title}</span>
        {subtitle && <span className="block truncate text-xs text-white/45">{subtitle}</span>}
      </span>
    </button>
  );
}

const SearchIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-white/45">
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.3-4.3" />
  </svg>
);

/** Navbar search overlay: pick a category, type, see live paginated results — all
 *  in place, never navigating to a separate page. */
export default function NavSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<SearchType>('Film');
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const modal = useContentModal();

  const debouncedQ = useDebouncedValue(q.trim(), 250);
  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useCategorySearchInfinite<AnySearchItem>(category, debouncedQ);

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const hasQuery = debouncedQ.length >= 1;

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  const activeLabel = CATEGORIES.find((c) => c.key === category)!.label.toLowerCase();

  const renderRow = (item: AnySearchItem) => {
    switch (category) {
      case 'Film': {
        const f = item as FilmSearchItemDto;
        return (
          <Row key={f.id} thumb={<PosterThumb url={f.posterUrl} title={f.title} />} title={f.title}
            onClick={() => { setOpen(false); modal.openFilmById(f.id); }} />
        );
      }
      case 'Series': {
        const s = item as SeriesSearchItemDto;
        return (
          <Row key={s.id} thumb={<PosterThumb url={s.posterUrl} title={s.title} />} title={s.title}
            onClick={() => { setOpen(false); modal.openSeriesById(s.id); }} />
        );
      }
      case 'Actor': {
        const a = item as ActorSearchItemDto;
        return (
          <Row key={a.id} thumb={<Avatar name={a.fullName} src={a.photoUrl} size="sm" />} title={a.fullName}
            onClick={() => go(paths.actor(a.id))} />
        );
      }
      case 'Group': {
        const g = item as GroupSearchItemDto;
        return (
          <Row key={g.id} thumb={<Avatar name={g.name} src={g.iconUrl} size="sm" />} title={g.name}
            subtitle={`${g.memberCount} member${g.memberCount === 1 ? '' : 's'}`}
            onClick={() => go(paths.group(g.id))} />
        );
      }
      case 'User': {
        const u = item as UserSearchItemDto;
        return (
          <Row key={u.id} thumb={<Avatar name={u.username} src={u.profilePictureUrl} size="sm" />} title={u.username}
            onClick={() => go(paths.user(u.id))} />
        );
      }
    }
  };

  return (
    <div ref={ref} className="relative">
      {/* Mobile (< md): icon-only trigger. The full input pill would push the token/
          bell/avatar past the pill edge on narrow screens, so below md the search
          collapses to a button that opens the overlay (which carries its own input). */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/60 transition-colors hover:text-white md:hidden"
      >
        <SearchIcon />
      </button>

      {/* Desktop (md+): inline input pill (unchanged). */}
      <div className="hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 focus-within:border-reel-red/40 md:flex">
        <SearchIcon />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          placeholder="Search…"
          aria-label="Search"
          className="w-40 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
        />
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-x-4 top-[4.5rem] w-auto overflow-hidden rounded-2xl border border-white/10 bg-noir-100/95 p-2 shadow-2xl backdrop-blur-xl md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-[min(24rem,calc(100vw-2rem))]"
          >
            {/* Mobile query input (the icon trigger has none; desktop types in the inline pill). */}
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
              placeholder="Search…"
              aria-label="Search"
              className="mb-2 w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/35 focus:border-reel-red/50 focus:outline-none md:hidden"
            />

            {/* category pills */}
            <div className="flex flex-wrap gap-1.5 pb-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-medium transition-colors',
                    category === c.key
                      ? 'bg-reel-red/15 text-white ring-1 ring-reel-red/50'
                      : 'text-white/55 hover:bg-white/5 hover:text-white/85',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="max-h-[60vh] overflow-y-auto border-t border-white/5 pt-2">
              {!hasQuery ? (
                <p className="px-3 py-6 text-center text-sm text-white/45">Type to search {activeLabel}.</p>
              ) : isLoading ? (
                <p className="px-3 py-6 text-center text-sm text-white/45">Searching…</p>
              ) : items.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-white/45">No {activeLabel} for “{debouncedQ}”.</p>
              ) : (
                <>
                  {items.map(renderRow)}
                  {hasNextPage && (
                    <button
                      type="button"
                      onClick={() => fetchNextPage()}
                      disabled={isFetchingNextPage}
                      className="mt-1 w-full rounded-lg border-t border-white/5 px-3 py-2.5 text-xs font-medium text-reel-red transition-colors hover:bg-reel-red/10 disabled:opacity-50"
                    >
                      {isFetchingNextPage ? 'Loading…' : 'Load more'}
                    </button>
                  )}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
