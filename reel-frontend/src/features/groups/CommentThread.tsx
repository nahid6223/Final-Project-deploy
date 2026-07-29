import { useState } from 'react';
import { motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import Skeleton from '@/components/ui/Skeleton';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { timeAgo } from '@/utils/time';
import ReactionBar from './ReactionBar';
import { useComments, useCreateComment, useDeleteComment, useCommentReactions, useReactToComment } from './hooks';
import type { GetGroupCommentDto, Guid } from '@/types/api';
import type { ReactionType } from '@/types/enums';

/** Comments for a post: composer + list, each comment with its own reactions. */
export default function CommentThread({
  postId,
  groupId,
  canModerate,
}: {
  postId: Guid;
  groupId: Guid;
  canModerate: boolean;
}) {
  const q = useComments(postId);
  const create = useCreateComment(postId, groupId);
  const [text, setText] = useState('');

  const submit = () => {
    const content = text.trim();
    if (!content) return;
    create.mutate(
      { content },
      {
        onSuccess: () => setText(''),
        onError: (e) => toast.error(extractApiError(e).message ?? 'Could not post comment.'),
      },
    );
  };

  const comments = q.data ?? [];

  return (
    <div className="mt-4 border-t border-white/5 pt-4">
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Write a comment…"
          maxLength={500}
          className="h-10 w-full rounded-full border border-white/10 bg-noir-200/60 px-4 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
        />
        <button
          onClick={submit}
          disabled={create.isPending || !text.trim()}
          className="shrink-0 rounded-full bg-reel-red px-4 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red-soft disabled:opacity-40"
        >
          Send
        </button>
      </div>

      {q.isLoading ? (
        <div className="mt-4 space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : comments.length === 0 ? (
        <p className="mt-4 text-center text-xs text-white/35">No comments yet — start the conversation.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {comments.map((c) => (
            <CommentItem key={c.id} comment={c} postId={postId} groupId={groupId} canModerate={canModerate} />
          ))}
        </div>
      )}
    </div>
  );
}

function CommentItem({
  comment,
  postId,
  groupId,
  canModerate,
}: {
  comment: GetGroupCommentDto;
  postId: Guid;
  groupId: Guid;
  canModerate: boolean;
}) {
  const me = useCurrentUserId();
  const reactions = useCommentReactions(comment.id);
  const react = useReactToComment(comment.id, postId);
  const del = useDeleteComment(postId, groupId);
  const canDelete = canModerate || comment.userId === me;

  const onReact = (type: ReactionType | null) =>
    react.mutate(type === null ? null : { type }, {
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not react.'),
    });

  const onDelete = () =>
    del.mutate(comment.id, {
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete comment.'),
    });

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2.5">
      <Avatar name={comment.username} src={comment.profilePictureUrl} size="xs" />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl bg-white/[0.04] px-3.5 py-2">
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold text-white">{comment.username}</span>
            <span className="text-[11px] text-white/35">{timeAgo(comment.createdAt)}</span>
          </div>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-white/80">{comment.content}</p>
        </div>
        <div className="mt-1 flex items-center gap-3 pl-1">
          <ReactionBar summary={reactions.data} onReact={onReact} pending={react.isPending} size="sm" />
          {canDelete && (
            <button
              onClick={onDelete}
              disabled={del.isPending}
              className="text-[11px] text-white/35 transition-colors hover:text-reel-red-soft disabled:opacity-40"
            >
              Delete
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
