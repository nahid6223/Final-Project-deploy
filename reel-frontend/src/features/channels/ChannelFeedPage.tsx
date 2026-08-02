import { useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import PaginationBar from '@/components/common/PaginationBar';
import { channelsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { timeAgo } from '@/utils/time';
import { cn } from '@/utils/cn';
import { posterUrl } from '@/utils/tmdb';
import type { GetChannelPostDto, Guid } from '@/types/api';

function HeartIcon({ filled }: { filled?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" className={filled ? 'fill-reel-red' : 'fill-none'} stroke="currentColor" strokeWidth="2">
      <path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z" />
    </svg>
  );
}

function PostCard({ post, onToggleReact, busy }: { post: GetChannelPostDto; onToggleReact: () => void; busy: boolean }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-noir-100/50 p-5">
      <div className="flex items-center gap-3">
        <Avatar name={post.authorUsername} src={post.authorAvatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-white/90">{post.authorUsername}</p>
          <p className="text-xs text-white/35">{timeAgo(post.createdAt)}</p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/80">{post.content}</p>
      {post.imageUrl && (
        <img src={posterUrl(post.imageUrl)} alt="" className="mt-3 max-h-96 w-full rounded-xl object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      )}
      <button
        type="button"
        onClick={onToggleReact}
        disabled={busy}
        className={cn(
          'mt-4 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
          post.isReactedByMe ? 'border-reel-red/50 text-reel-red-soft' : 'border-white/15 text-white/60 hover:text-white',
        )}
      >
        <HeartIcon filled={post.isReactedByMe} />
        {post.reactionsCount}
      </button>
    </div>
  );
}

export default function ChannelFeedPage() {
  const { id } = useParams<{ id: Guid }>();
  const qc = useQueryClient();
  const { roles, isAdmin } = useAuth();
  const canPost = isAdmin || roles.includes('Moderator');

  const [page, setPage] = useState(1);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');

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
    mutationFn: () => channelsService.createPost(id!, { content: content.trim(), imageUrl: imageUrl.trim() || null }),
    onSuccess: () => {
      setContent('');
      setImageUrl('');
      setPage(1);
      qc.invalidateQueries({ queryKey: ['channel-posts', id] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not post.'),
  });

  const reactMut = useMutation({
    mutationFn: (p: GetChannelPostDto) => (p.isReactedByMe ? channelsService.unreact(p.id) : channelsService.react(p.id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channel-posts', id] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not react.'),
  });

  const c = channel.data;
  const items = posts.data?.items ?? [];

  return (
    <div className="mx-auto max-w-2xl px-6 pb-16">
      {channel.isLoading ? (
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
      ) : !c ? (
        <div className="pt-10"><EmptyState title="Channel not found" description="This channel doesn’t exist or isn’t approved." /></div>
      ) : (
        <>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="pt-8">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white sm:text-4xl">{c.name}</h1>
                {c.description && <p className="mt-2 text-sm text-white/60">{c.description}</p>}
                <p className="mt-1 text-xs text-white/40">{c.subscribersCount} subscriber{c.subscribersCount === 1 ? '' : 's'}</p>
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
            </div>
          </motion.div>

          {/* Composer (Admin/Moderator) */}
          {canPost && (
            <div className="mt-8 rounded-2xl border border-white/10 bg-noir-100/50 p-4">
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                placeholder="Write an announcement…"
                className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
              />
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Image URL (optional)"
                className="mt-2 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
              />
              <div className="mt-3 flex justify-end">
                <ShinyButton onClick={() => postMut.mutate()} disabled={postMut.isPending || content.trim().length === 0}>
                  {postMut.isPending ? 'Posting…' : 'Post'}
                </ShinyButton>
              </div>
            </div>
          )}

          <div className="mt-8 space-y-4">
            {posts.isLoading ? (
              Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-white/5" />)
            ) : items.length === 0 ? (
              <EmptyState title="No posts yet" description="Announcements will show up here." />
            ) : (
              items.map((p) => <PostCard key={p.id} post={p} busy={reactMut.isPending} onToggleReact={() => reactMut.mutate(p)} />)
            )}
          </div>

          {posts.data && <PaginationBar page={posts.data.page} totalPages={posts.data.totalPages} onPage={setPage} className="pt-6" />}
        </>
      )}
    </div>
  );
}
