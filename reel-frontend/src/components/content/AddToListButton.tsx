import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { cn } from '@/utils/cn';
import { userListsService } from '@/api/services';
import type { Guid, UserListSummaryDto } from '@/types/api';
import { useMyLists, useAddListItem, useRemoveListItem, useCreateList } from '@/features/lists/hooks';
import {
  useFilmWatchlist,
  useSeriesWatchlist,
  useToggleFilmWatchlist,
  useToggleSeriesWatchlist,
  useWatchHistory,
  findWatchRow,
} from './hooks';

const PANEL_W = 268;

/** "Add to List" action + popover for the content detail modal. Shows the user's
 *  lists with a checkmark for those already holding this item, plus inline
 *  quick-create. Portaled so the modal's scroll container can't clip it. */
export default function AddToListButton({ filmId, seriesId }: { filmId?: Guid; seriesId?: Guid }) {
  const userId = useCurrentUserId();
  const contentId = (filmId ?? seriesId)!;

  const lists = useMyLists();
  const addItem = useAddListItem();
  const removeItem = useRemoveListItem();
  const createList = useCreateList();

  // Watchlist is a pinned pseudo-list at the top of the popover. It's backed by
  // the dedicated watchlist endpoints (not a custom list), so it keeps its own
  // status + toggle logic — identical to the former standalone button.
  const filmWl = useFilmWatchlist();
  const seriesWl = useSeriesWatchlist();
  const toggleFilmWl = useToggleFilmWatchlist();
  const toggleSeriesWl = useToggleSeriesWatchlist();
  const inWatchlist = filmId
    ? !!filmWl.data?.some((w) => w.filmId === filmId)
    : !!seriesWl.data?.some((w) => w.seriesId === seriesId);
  const wlPending = toggleFilmWl.isPending || toggleSeriesWl.isPending;

  // Match the old standalone button: hide the Watchlist row once a FILM is
  // marked watched (no point watchlisting something already seen). Series never
  // hid it, so this only applies when we have a filmId.
  const history = useWatchHistory();
  const filmWatched = !!filmId && !!findWatchRow(history.data, { filmId })?.isCompleted;
  const showWatchlist = !filmWatched;

  const toggleWatchlist = () => {
    const onSuccess = () => toast.success(inWatchlist ? 'Removed from watchlist.' : 'Added to watchlist.');
    if (filmId) toggleFilmWl.mutate({ filmId, inList: inWatchlist }, { onSuccess });
    else if (seriesId) toggleSeriesWl.mutate({ seriesId, inList: inWatchlist }, { onSuccess });
  };

  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  const [newMode, setNewMode] = useState(false);
  const [newName, setNewName] = useState('');
  const [busyListId, setBusyListId] = useState<Guid | null>(null); // list mid-toggle (add/remove)

  const closeMenu = () => { setPos(null); setNewMode(false); setNewName(''); };

  // Reposition-stale on scroll/resize → close (the modal body scrolls).
  useEffect(() => {
    if (!pos) return;
    const close = () => closeMenu();
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [pos]);

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (pos) { closeMenu(); return; }
    if (!userId) { toast.info('Sign in to use lists.'); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const estH = 320;
    const up = window.innerHeight - r.bottom < estH + 12;
    setPos({
      left: Math.min(Math.max(8, r.left), window.innerWidth - PANEL_W - 8),
      top: up ? undefined : r.bottom + 8,
      bottom: up ? window.innerHeight - r.top + 8 : undefined,
    });
  };

  const add = (listId: Guid, name: string) => {
    setBusyListId(listId);
    addItem.mutate(
      { listId, filmId, seriesId },
      {
        onSuccess: () => toast.success(`Added to “${name}”.`),
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not add to list.'),
        onSettled: () => setBusyListId(null),
      },
    );
  };

  // Remove this item from a list — resolve its item id within that list, then delete.
  const remove = async (list: UserListSummaryDto) => {
    setBusyListId(list.id);
    try {
      const detail = await userListsService.get(list.id);
      const entry = detail.items.find((i) => i.contentId === contentId);
      if (!entry) { toast.error('Couldn’t find this item in the list.'); return; }
      await new Promise<void>((resolve) =>
        removeItem.mutate(
          { listId: list.id, itemId: entry.id },
          {
            onSuccess: () => { toast.success(`Removed from “${list.name}”.`); resolve(); },
            onError: (e) => { toast.error(extractApiError(e).message ?? 'Could not remove from list.'); resolve(); },
          },
        ),
      );
    } catch (e) {
      toast.error(extractApiError(e).message ?? 'Could not update list.');
    } finally {
      setBusyListId(null);
    }
  };

  // Toggle membership: checked → remove, unchecked → add.
  const toggleMembership = (list: UserListSummaryDto) => {
    if (list.contentIds.includes(contentId)) remove(list);
    else add(list.id, list.name);
  };

  const submitNew = () => {
    const name = newName.trim();
    if (!name) return;
    createList.mutate(
      { name, description: null },
      {
        onSuccess: (list) => { add(list.id, list.name); setNewName(''); setNewMode(false); },
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not create list.'),
      },
    );
  };

  const myLists = lists.data ?? [];

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        className={cn(
          'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors',
          pos ? 'border-reel-red/60 bg-reel-red/15 text-white shadow-glow-sm'
              : 'border-white/15 bg-white/[0.04] text-white/85 hover:border-white/30 hover:text-white',
        )}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M4 6h11M4 12h11M4 18h7M17 15v6M14 18h6" />
        </svg>
        Add to List
      </button>

      {pos && createPortal(
        <>
          <div className="fixed inset-0 z-[110]" onClick={closeMenu} />
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, width: PANEL_W }}
              className="z-[111] overflow-hidden rounded-2xl border border-white/10 bg-noir-200 shadow-2xl"
            >
              <div className="border-b border-white/10 px-4 py-2.5">
                <p className="text-sm font-semibold text-white">Add to list</p>
              </div>

              <div className="max-h-64 overflow-y-auto p-1.5">
                {/* Pinned Watchlist — always first, above the divider. Hidden once a
                    film is marked watched (series always show it). */}
                {showWatchlist && (
                  <>
                    <button
                      type="button"
                      disabled={wlPending}
                      onClick={toggleWatchlist}
                      className={cn(
                        'group/row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/10 disabled:opacity-60',
                        inWatchlist ? 'text-white/90' : 'text-white/75',
                      )}
                    >
                      <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                        inWatchlist ? 'border-reel-red bg-reel-red text-white' : 'border-white/25 group-hover/row:border-white/50')}>
                        {inWatchlist && <svg width="11" height="11" viewBox="0 0 24 24" className="fill-current"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" /></svg>}
                      </span>
                      <span className="min-w-0 flex-1 truncate font-medium">Watchlist</span>
                      <svg width="13" height="13" viewBox="0 0 24 24" className="shrink-0 text-white/30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 4h12v16l-6-4-6 4z" />
                      </svg>
                    </button>

                    <div className="mx-1 my-1.5 border-t border-white/10" />
                  </>
                )}

                {lists.isLoading ? (
                  <div className="space-y-1.5 p-1.5">
                    {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-white/5" />)}
                  </div>
                ) : myLists.length === 0 ? (
                  <p className="px-2.5 py-3 text-center text-xs text-white/40">No lists yet — create one below.</p>
                ) : (
                  myLists.map((l) => {
                    const inList = l.contentIds.includes(contentId);
                    const busy = busyListId === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        disabled={busyListId !== null}
                        onClick={() => toggleMembership(l)}
                        className={cn(
                          'group/row flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-white/10 disabled:opacity-60',
                          inList ? 'text-white/90' : 'text-white/75',
                        )}
                      >
                        <span className={cn('flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                          inList ? 'border-reel-red bg-reel-red text-white' : 'border-white/25 group-hover/row:border-white/50')}>
                          {inList && <svg width="11" height="11" viewBox="0 0 24 24" className="fill-current"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" /></svg>}
                        </span>
                        <span className="min-w-0 flex-1 truncate">{l.name}</span>
                        <span className="shrink-0 text-[11px] text-white/35">{busy ? '…' : l.itemCount}</span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="border-t border-white/10 p-1.5">
                {newMode ? (
                  <div className="flex items-center gap-1.5 p-1">
                    <input
                      autoFocus
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitNew(); } if (e.key === 'Escape') setNewMode(false); }}
                      placeholder="New list name…"
                      maxLength={80}
                      className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={submitNew}
                      disabled={!newName.trim() || createList.isPending}
                      className="shrink-0 rounded-lg bg-reel-red px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-reel-red/90 disabled:opacity-50"
                    >
                      {createList.isPending ? '…' : 'Add'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setNewMode(true)}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-reel-red-soft transition-colors hover:bg-white/5"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                    New list
                  </button>
                )}
              </div>
            </motion.div>
          </AnimatePresence>
        </>,
        document.body,
      )}
    </>
  );
}
