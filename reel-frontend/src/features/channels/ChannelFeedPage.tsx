import { useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Modal, ShinyButton } from '@/components/ui';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import PaginationBar from '@/components/common/PaginationBar';
import MediaUploadField from '@/components/common/MediaUploadField';
import { channelsService, uploadsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { timeAgo } from '@/utils/time';
import { cn } from '@/utils/cn';
import { posterUrl } from '@/utils/tmdb';
import { REACTIONS, ReactionType } from '@/types/enums';
import type { FileUploadResult, GetChannelPostDto, Guid } from '@/types/api';

/* -------------------------------- Reactions ------------------------------- */

function ReactionBar({
  post,
  onPick,
  busy,
}: {
  post: GetChannelPostDto;
  onPick: (type: ReactionType) => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const countByType = new Map(post.reactionCounts.map((r) => [r.type, r.count]));
  const present = REACTIONS.filter((r) => (countByType.get(r.type) ?? 0) > 0);

  return (
    <div className="relative mt-4 flex flex-wrap items-center gap-1.5">
      {/* Per-type count pills — the viewer's own choice is highlighted crimson. */}
      {present.map((r) => {
        const mine = post.myReaction === r.type;
        return (
          <button
            key={r.type}
            type="button"
            onClick={() => onPick(r.type)}
            disabled={busy}
            title={r.label}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-50',
              mine
                ? 'border-reel-red/60 bg-reel-red/15 text-white'
                : 'border-white/10 bg-white/[0.03] text-white/60 hover:text-white',
            )}
          >
            <span className="text-sm leading-none">{r.emoji}</span>
            <span className="tabular-nums">{countByType.get(r.type)}</span>
          </button>
        );
      })}

      {/* Add-reaction trigger + popover picker */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
        aria-label="Add reaction"
        className={cn(
          'inline-flex h-7 w-7 items-center justify-center rounded-full border transition-colors disabled:opacity-50',
          open ? 'border-reel-red/50 text-reel-red-soft' : 'border-white/10 text-white/50 hover:text-white',
        )}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><line x1="9" y1="9" x2="9.01" y2="9" /><line x1="15" y1="9" x2="15.01" y2="9" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.95 }}
              transition={{ duration: 0.14 }}
              className="absolute bottom-full left-0 z-20 mb-1.5 flex gap-0.5 rounded-full border border-white/10 bg-noir-100/95 p-1 shadow-xl backdrop-blur"
            >
              {REACTIONS.map((r) => (
                <button
                  key={r.type}
                  type="button"
                  title={r.label}
                  onClick={() => { onPick(r.type); setOpen(false); }}
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-white/10',
                    post.myReaction === r.type && 'bg-reel-red/20',
                  )}
                >
                  {r.emoji}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------- Post ---------------------------------- */

function PostCard({
  post,
  onPick,
  busy,
  canDelete,
  onDelete,
}: {
  post: GetChannelPostDto;
  onPick: (type: ReactionType) => void;
  busy: boolean;
  canDelete: boolean;
  onDelete: () => void;
}) {
  return (
    <div className="group rounded-2xl border border-white/10 bg-noir-100/50 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={post.authorUsername} src={post.authorAvatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white/90">{post.authorUsername}</p>
          <p className="text-xs text-white/35">{timeAgo(post.createdAt)}</p>
        </div>
        {canDelete && !post.isDeleted && (
          <button
            type="button"
            onClick={onDelete}
            className="ml-auto text-xs text-white/30 opacity-0 transition-opacity hover:text-reel-red-soft group-hover:opacity-100"
          >
            Delete
          </button>
        )}
      </div>

      {post.isDeleted ? (
        <p className="mt-3 text-sm italic text-white/30">
          {post.deletedByUsername ? `Deleted by ${post.deletedByUsername}` : 'post deleted'}
        </p>
      ) : (
        <>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/80">{post.content}</p>
          {post.imageUrl && (
            <img src={posterUrl(post.imageUrl)} alt="" className="mt-3 max-h-96 rounded-xl" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          )}
          <ReactionBar post={post} onPick={onPick} busy={busy} />
        </>
      )}
    </div>
  );
}

/* -------------------------------- Feed page ------------------------------- */

export default function ChannelFeedPage() {
  const { id } = useParams<{ id: Guid }>();
  const qc = useQueryClient();
  const { user, roles, isAdmin } = useAuth();
  const canPost = isAdmin || roles.includes('Moderator');
  const canModerate = canPost; // Admin/Moderator may delete any post
  const canManage = canPost;   // Admin/Moderator may open channel settings

  const [page, setPage] = useState(1);
  const [content, setContent] = useState('');
  const [attachment, setAttachment] = useState<FileUploadResult | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<Guid | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);

  const channel = useQuery({ queryKey: ['channel', id], queryFn: () => channelsService.get(id!), enabled: !!id });
  const posts = useQuery({
    queryKey: ['channel-posts', id, page],
    queryFn: () => channelsService.posts(id!, { page, pageSize: 20 }),
    enabled: !!id,
    placeholderData: keepPreviousData,
  });

  const subMut = useMutation({
    mutationFn: (subscribed: boolean) => (subscribed ? channelsService.unsubscribe(id!) : channelsService.subscribe(id!)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channel', id] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update subscription.'),
  });

  const postMut = useMutation({
    mutationFn: () => channelsService.createPost(id!, { content: content.trim(), imageUrl: attachment?.url ?? null }),
    onSuccess: () => {
      setContent('');
      setAttachment(null);
      setPage(1);
      qc.invalidateQueries({ queryKey: ['channel-posts', id] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not post.'),
  });

  const reactMut = useMutation({
    mutationFn: ({ postId, type }: { postId: Guid; type: ReactionType }) => channelsService.react(postId, type),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channel-posts', id] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not react.'),
  });
  const unreactMut = useMutation({
    mutationFn: (postId: Guid) => channelsService.unreact(postId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channel-posts', id] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not react.'),
  });
  // Clicking your current reaction clears it; any other picks/replaces it.
  const pickReaction = (post: GetChannelPostDto, type: ReactionType) => {
    if (post.myReaction === type) unreactMut.mutate(post.id);
    else reactMut.mutate({ postId: post.id, type });
  };

  const deleteMut = useMutation({
    mutationFn: (postId: Guid) => channelsService.deletePost(postId),
    onSuccess: () => {
      setConfirmDeleteId(null);
      qc.invalidateQueries({ queryKey: ['channel-posts', id] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete.'),
  });

  const recommendMut = useMutation({
    mutationFn: () => channelsService.recommend(id!),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channel', id] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update.'),
  });

  const c = channel.data;
  const items = posts.data?.items ?? [];
  const reacting = reactMut.isPending || unreactMut.isPending;

  if (channel.isLoading) {
    return <div className="mx-auto max-w-6xl px-6 pt-16"><div className="h-40 animate-pulse rounded-2xl bg-white/5" /></div>;
  }
  if (!c) {
    return <div className="mx-auto max-w-6xl px-6 pt-16"><EmptyState title="Channel not found" description="This channel doesn’t exist or isn’t approved." /></div>;
  }

  // Sidebar body — reused by the desktop column and the mobile drawer.
  const sidebarContent = (
    <div className="space-y-5">
      {canManage && (
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] px-4 py-3 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-300/[0.12]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
          Manage Channel
        </button>
      )}

      {/* About card */}
      <div className="rounded-2xl border border-white/10 bg-noir-100/50 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">About</h2>
        {c.isRecommended && (
          <span className="mb-3 inline-block rounded-full bg-reel-red/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-reel-red-soft">
            Recommended
          </span>
        )}
        {c.description ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-white/70">{c.description}</p>
        ) : (
          <p className="text-sm text-white/30">No description.</p>
        )}
        <dl className="mt-4 space-y-2 border-t border-white/5 pt-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-white/40">Subscribers</dt>
            <dd className="font-semibold text-white/85">{c.subscribersCount}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-white/40">Created by</dt>
            <dd className="truncate font-medium text-white/70">{c.createdByUsername}</dd>
          </div>
        </dl>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex flex-wrap items-start justify-between gap-4 pt-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white sm:text-4xl">{c.name}</h1>
            {c.isRecommended && (
              <span className="rounded-full bg-reel-red/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-reel-red-soft">Recommended</span>
            )}
          </div>
          <p className="mt-1 text-sm text-white/40">{c.subscribersCount} subscriber{c.subscribersCount === 1 ? '' : 's'} · by {c.createdByUsername}</p>
        </div>
        <button
          type="button"
          onClick={() => subMut.mutate(c.isSubscribedByMe)}
          disabled={subMut.isPending}
          className={cn(
            'shrink-0 rounded-full border px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-50',
            c.isSubscribedByMe ? 'border-white/15 text-white/70 hover:border-white/30 hover:text-white' : 'border-reel-red/60 bg-reel-red/15 text-white hover:bg-reel-red/25',
          )}
        >
          {c.isSubscribedByMe ? 'Subscribed' : 'Subscribe'}
        </button>
      </motion.div>

      {/* Two-column: post feed (left) + info/management sidebar (right) */}
      <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">
          {/* Mobile-only: open the info/management sidebar as a drawer */}
          <div className="mb-3 flex items-center justify-end lg:hidden">
            <button
              onClick={() => setInfoDrawerOpen(true)}
              className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              About
            </button>
          </div>

          {/* Composer (Admin/Moderator) */}
          {canPost && (
            <div className="rounded-2xl border border-white/10 bg-noir-100/50 p-4">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                placeholder="Write an announcement…"
                className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
              />
              <div className="mt-2">
                <MediaUploadField
                  value={attachment}
                  onChange={setAttachment}
                  upload={(file, onProgress) => uploadsService.channelImage(id!, file, onProgress)}
                />
              </div>
              <div className="mt-3 flex justify-end">
                <ShinyButton onClick={() => postMut.mutate()} disabled={postMut.isPending || content.trim().length === 0}>
                  {postMut.isPending ? 'Posting…' : 'Post'}
                </ShinyButton>
              </div>
            </div>
          )}

          <div className={cn('space-y-4', canPost && 'mt-6')}>
            {posts.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/5" />)
            ) : items.length === 0 ? (
              <EmptyState title="No posts yet" description="Announcements will show up here." />
            ) : (
              items.map((p) => (
                <PostCard
                  key={p.id}
                  post={p}
                  busy={reacting}
                  onPick={(type) => pickReaction(p, type)}
                  canDelete={p.authorUserId === user?.id || canModerate}
                  onDelete={() => setConfirmDeleteId(p.id)}
                />
              ))
            )}
          </div>

          {posts.data && <PaginationBar page={posts.data.page} totalPages={posts.data.totalPages} onPage={setPage} className="pt-6" />}
        </div>

        {/* Desktop sidebar */}
        <aside className="hidden lg:block lg:w-[300px] lg:shrink-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 xl:w-[320px]">
          {sidebarContent}
        </aside>
      </div>

      {/* Mobile drawer */}
      <AnimatePresence>
        {infoDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] lg:hidden"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setInfoDrawerOpen(false)} aria-hidden />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="absolute right-0 top-0 flex h-full w-[86%] max-w-[340px] flex-col overflow-y-auto border-l border-white/10 bg-noir-100/95 p-4 shadow-2xl backdrop-blur"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-semibold uppercase tracking-wide text-white/40">Channel</span>
                <button
                  onClick={() => setInfoDrawerOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
                </button>
              </div>
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Manage Channel — settings modal (Admin/Moderator) */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Channel Settings" size="lg">
        <div className="space-y-6">
          <section>
            <p className="text-sm font-semibold text-white">Channel details</p>
            <div className="mt-3 space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="text-white/40">Name</span>
                <span className="font-medium text-white/85">{c.name}</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-white/40">Description</span>
                <span className="max-w-[70%] text-right text-white/70">{c.description || '—'}</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-white/40">Subscribers</span>
                <span className="font-medium text-white/85">{c.subscribersCount}</span>
              </div>
            </div>
          </section>

          {isAdmin && (
            <section className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.03] p-5">
              <p className="text-sm font-semibold text-amber-200/80">Visibility</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-white/50">
                  {c.isRecommended ? 'This channel is featured in the Recommended section.' : 'Feature this channel in the Recommended section.'}
                </p>
                <button
                  onClick={() => recommendMut.mutate()}
                  disabled={recommendMut.isPending}
                  className={cn(
                    'shrink-0 rounded-full border px-5 py-2 text-sm font-semibold transition-colors disabled:opacity-50',
                    c.isRecommended
                      ? 'border-white/15 text-white/70 hover:border-white/30 hover:text-white'
                      : 'border-reel-red/60 bg-reel-red/15 text-white hover:bg-reel-red/25',
                  )}
                >
                  {recommendMut.isPending ? '…' : c.isRecommended ? 'Remove from Recommended' : 'Mark as Recommended'}
                </button>
              </div>
            </section>
          )}
        </div>
      </Modal>

      {/* Confirm post deletion */}
      <Modal
        open={!!confirmDeleteId}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete post"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmDeleteId(null)}>Cancel</ShinyButton>
            <ShinyButton variant="solid" size="sm" disabled={deleteMut.isPending} onClick={() => confirmDeleteId && deleteMut.mutate(confirmDeleteId)}>Delete</ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">Delete this post? This can’t be undone.</p>
      </Modal>
    </div>
  );
}
