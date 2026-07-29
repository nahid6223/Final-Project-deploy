import { useState } from 'react';
import { motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import { ShinyButton } from '@/components/ui';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { posterUrl } from '@/utils/tmdb';
import { timeAgo } from '@/utils/time';
import { MediaType } from '@/types/enums';
import ReactionBar from './ReactionBar';
import CommentThread from './CommentThread';
import { usePostReactions, useReactToPost, useDeletePost, useUpdatePost } from './hooks';
import type { GetGroupPostDto, Guid } from '@/types/api';
import type { ReactionType } from '@/types/enums';

/** A single post: author, body, optional media, reactions, and a comment thread. */
export default function PostCard({
  post,
  groupId,
  canModerate,
}: {
  post: GetGroupPostDto;
  groupId: Guid;
  canModerate: boolean;
}) {
  const me = useCurrentUserId();
  const reactions = usePostReactions(post.id);
  const react = useReactToPost(post.id, groupId);
  const del = useDeletePost(groupId);
  const update = useUpdatePost(groupId);

  const [showComments, setShowComments] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(post.content ?? '');

  const isMine = post.userId === me;
  const canDelete = canModerate || isMine;

  const onReact = (type: ReactionType | null) =>
    react.mutate(type === null ? null : { type }, {
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not react.'),
    });

  const onDelete = () =>
    del.mutate(post.id, {
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete post.'),
    });

  const saveEdit = () => {
    update.mutate(
      { postId: post.id, dto: { content: draft.trim() || null, mediaUrl: post.mediaUrl, mediaType: post.mediaType ?? undefined } },
      {
        onSuccess: () => setEditing(false),
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not save changes.'),
      },
    );
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-2xl border border-white/10 bg-noir-100/60 p-4"
    >
      <header className="flex items-start gap-3">
        <Avatar name={post.username} src={post.profilePictureUrl} size="md" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{post.username}</p>
          <p className="text-[11px] text-white/35">{timeAgo(post.createdAt)}</p>
        </div>
        {(isMine || canDelete) && !editing && (
          <div className="flex items-center gap-2">
            {isMine && (
              <button
                onClick={() => { setDraft(post.content ?? ''); setEditing(true); }}
                className="text-xs text-white/40 transition-colors hover:text-white"
              >
                Edit
              </button>
            )}
            {canDelete && (
              <button
                onClick={onDelete}
                disabled={del.isPending}
                className="text-xs text-white/40 transition-colors hover:text-reel-red-soft disabled:opacity-40"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <div className="mt-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={2000}
            className="w-full resize-none rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white focus:border-reel-red/60 focus:outline-none"
          />
          <div className="mt-2 flex justify-end gap-2">
            <ShinyButton variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={update.isPending}>
              Cancel
            </ShinyButton>
            <ShinyButton variant="solid" size="sm" onClick={saveEdit} disabled={update.isPending}>
              {update.isPending ? 'Saving…' : 'Save'}
            </ShinyButton>
          </div>
        </div>
      ) : (
        <>
          {post.content && (
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-white/85">{post.content}</p>
          )}
          {post.mediaUrl && (
            <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-noir-300">
              {post.mediaType === MediaType.Video ? (
                <video src={post.mediaUrl} controls className="max-h-[28rem] w-full" />
              ) : (
                <img
                  src={posterUrl(post.mediaUrl)}
                  alt=""
                  className="max-h-[28rem] w-full object-cover"
                  onError={(e) => { e.currentTarget.parentElement!.style.display = 'none'; }}
                />
              )}
            </div>
          )}
        </>
      )}

      <div className="mt-3 flex items-center gap-4 border-t border-white/5 pt-3">
        <ReactionBar summary={reactions.data} onReact={onReact} pending={react.isPending} />
        <button
          onClick={() => setShowComments((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium text-white/55 ring-1 ring-white/10 transition-colors hover:text-white hover:ring-white/25"
        >
          <CommentIcon />
          {post.commentCount > 0 ? post.commentCount : ''} {showComments ? 'Hide' : 'Comment'}
        </button>
      </div>

      {showComments && <CommentThread postId={post.id} groupId={groupId} canModerate={canModerate} />}
    </motion.article>
  );
}

const CommentIcon = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
  </svg>
);
