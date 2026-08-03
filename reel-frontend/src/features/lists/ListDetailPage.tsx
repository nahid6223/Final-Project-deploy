import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Modal, PosterCard, ShinyButton } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type { Guid, UserListItemDto } from '@/types/api';
import { useListDetail, useRemoveListItem, useReorderList, useDeleteList } from './hooks';

/** Small round control used under owner items (move / remove). */
function CtrlButton({ label, onClick, disabled, tone }: { label: string; onClick: () => void; disabled?: boolean; tone?: 'red' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-lg border text-xs transition-colors disabled:opacity-30',
        tone === 'red'
          ? 'border-reel-red/40 text-reel-red-soft hover:bg-reel-red/10'
          : 'border-white/15 text-white/60 hover:border-white/30 hover:text-white',
      )}
    >
      {label === 'Move left' ? '‹' : label === 'Move right' ? '›' : '✕'}
    </button>
  );
}

export default function ListDetailPage() {
  const { id } = useParams<{ id: Guid }>();
  const navigate = useNavigate();
  const modal = useContentModal();
  const currentUserId = useCurrentUserId();

  const { data: list, isLoading, isError } = useListDetail(id);
  const removeItem = useRemoveListItem();
  const reorder = useReorderList();
  const deleteList = useDeleteList();

  const [order, setOrder] = useState<UserListItemDto[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Keep a local ordered copy so reordering feels instant; resync on server data.
  useEffect(() => {
    if (list?.items) setOrder(list.items);
  }, [list?.items]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 pb-16 pt-8">
        <div className="h-40 animate-pulse rounded-2xl bg-white/5" />
      </div>
    );
  }
  if (isError || !list) {
    return (
      <div className="mx-auto max-w-6xl px-6 pt-16">
        <EmptyState title="List not found" description="This list doesn’t exist or the link is broken." />
      </div>
    );
  }

  const isOwner = !!currentUserId && currentUserId === list.ownerUserId;
  const cover = posterUrl(list.coverImageUrl);

  const openItem = (item: UserListItemDto) => {
    if (item.contentType === 'film') modal.openFilmById(item.contentId);
    else modal.openSeriesById(item.contentId);
  };

  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[index], next[j]] = [next[j], next[index]];
    setOrder(next);
    reorder.mutate({ listId: list.id, itemIds: next.map((x) => x.id) });
  };

  const remove = (item: UserListItemDto) => {
    removeItem.mutate(
      { listId: list.id, itemId: item.id },
      { onError: (e) => toast.error(extractApiError(e).message ?? 'Could not remove item.') },
    );
  };

  const share = () => {
    const url = `${window.location.origin}${paths.list(list.id)}`;
    navigator.clipboard?.writeText(url).then(
      () => toast.success('Link copied to clipboard!'),
      () => toast.error('Could not copy the link.'),
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex flex-col gap-5 pt-8 sm:flex-row sm:items-end">
        <div className="mx-auto w-40 shrink-0 sm:mx-0">
          <div className="aspect-[2/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-noir-200 shadow-2xl">
            {cover ? (
              <img src={cover} alt={list.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0">
                <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white/15"><path d="M4 6h16M4 12h16M4 18h10" strokeLinecap="round" /></svg>
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <p className="eyebrow mb-2">List</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white sm:text-5xl">{list.name}</h1>
          <p className="mt-2 text-sm text-white/40">
            {list.items.length} item{list.items.length === 1 ? '' : 's'} · by {list.ownerUsername}
          </p>
          {list.description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">{list.description}</p>}

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
            <ShinyButton
              onClick={share}
              leftIcon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>}
            >
              Share
            </ShinyButton>
            {isOwner && (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-full border border-reel-red/50 bg-reel-red/10 px-5 py-2 text-sm font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20"
              >
                Delete list
              </button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Items */}
      <div className="mt-10">
        {order.length === 0 ? (
          <EmptyState
            title="This list is empty"
            description={isOwner ? 'Open any film or series and use “Add to List” to add it here.' : 'The owner hasn’t added anything yet.'}
          />
        ) : reorder.isPending && order.length === 0 ? (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => <PosterSkeleton key={i} />)}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-4 lg:grid-cols-6">
            {order.map((item, i) => (
              <div key={item.id}>
                <PosterCard
                  title={item.title}
                  posterUrl={posterUrl(item.posterUrl)}
                  rating={item.imdbRating}
                  fullWidth
                  onClick={() => openItem(item)}
                />
                {isOwner && (
                  <div className="mt-1.5 flex items-center justify-center gap-1.5">
                    <CtrlButton label="Move left" onClick={() => move(i, -1)} disabled={i === 0 || reorder.isPending} />
                    <CtrlButton label="Move right" onClick={() => move(i, 1)} disabled={i === order.length - 1 || reorder.isPending} />
                    <CtrlButton label="Remove" tone="red" onClick={() => remove(item)} disabled={removeItem.isPending} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirm delete list */}
      <Modal
        open={confirmDelete}
        onClose={() => !deleteList.isPending && setConfirmDelete(false)}
        title="Delete list"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={deleteList.isPending}>Cancel</ShinyButton>
            <ShinyButton
              variant="solid"
              size="sm"
              disabled={deleteList.isPending}
              onClick={() => deleteList.mutate(list.id, {
                onSuccess: () => { toast.success('List deleted.'); navigate(paths.profile); },
                onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete list.'),
              })}
            >
              {deleteList.isPending ? 'Deleting…' : 'Delete'}
            </ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Delete <span className="font-semibold text-white">{list.name}</span>? This can’t be undone.
        </p>
      </Modal>
    </div>
  );
}
