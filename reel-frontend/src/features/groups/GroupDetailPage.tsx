import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import { ShinyButton } from '@/components/ui';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { timeAgo } from '@/utils/time';
import { GroupMemberRole, GroupMemberRoleLabel } from '@/types/enums';
import { useGroup, useGroupMembers, useGroupPosts, useJoinGroup, useLeaveGroup } from './hooks';
import PostComposer from './PostComposer';
import PostCard from './PostCard';
import CreateGroupModal from './CreateGroupModal';

export default function GroupDetailPage() {
  const { id = '' } = useParams();
  const { user, isAdmin } = useAuth();
  const group = useGroup(id);
  const members = useGroupMembers(id);
  const posts = useGroupPosts(id);
  const join = useJoinGroup();
  const leave = useLeaveGroup();
  const [editing, setEditing] = useState(false);

  const myMembership = useMemo(
    () => (members.data ?? []).find((m) => m.userId === user?.id),
    [members.data, user?.id],
  );
  const isMember = !!myMembership;
  const canModerate =
    isAdmin ||
    myMembership?.role === GroupMemberRole.Owner ||
    myMembership?.role === GroupMemberRole.Moderator;
  const canEditGroup = isAdmin || group.data?.createdByUserId === user?.id;

  const onJoin = () =>
    join.mutate(id, {
      onSuccess: () => toast.success('Joined the group!'),
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not join.'),
    });
  const onLeave = () =>
    leave.mutate(id, {
      onSuccess: () => toast.info('You left the group.'),
      onError: (e) => toast.error(extractApiError(e).message ?? 'Could not leave.'),
    });

  if (group.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-6 pb-10">
        <Skeleton className="h-40 rounded-3xl" />
        <Skeleton className="mt-6 h-28 rounded-2xl" />
      </div>
    );
  }
  if (group.isError || !group.data) {
    return (
      <div className="mx-auto max-w-3xl px-6 pb-10">
        <BackLink />
        <EmptyState title="Group not found" description="It may have been deleted." />
      </div>
    );
  }

  const g = group.data;
  const memberList = members.data ?? [];

  return (
    <div className="mx-auto max-w-3xl px-6 pb-10">
      <BackLink />

      {/* header */}
      <motion.header
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mt-3 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-ember-900/40 to-noir-100/60 p-6"
      >
        <div className="flex items-start gap-4">
          <Avatar name={g.name} src={g.iconUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white">{g.name}</h1>
            <p className="mt-1 text-xs text-white/40">
              {g.memberCount} {g.memberCount === 1 ? 'member' : 'members'} · created {timeAgo(g.createdAt)} by{' '}
              <span className="text-white/70">{g.createdByUsername}</span>
            </p>
            {g.description && <p className="mt-3 text-sm text-white/70">{g.description}</p>}
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            {isMember ? (
              <ShinyButton variant="ghost" size="sm" onClick={onLeave} disabled={leave.isPending}>
                {leave.isPending ? 'Leaving…' : 'Leave'}
              </ShinyButton>
            ) : (
              <ShinyButton variant="solid" size="sm" onClick={onJoin} disabled={join.isPending}>
                {join.isPending ? 'Joining…' : 'Join'}
              </ShinyButton>
            )}
            {canEditGroup && (
              <ShinyButton variant="outline" size="sm" onClick={() => setEditing(true)}>
                Edit
              </ShinyButton>
            )}
          </div>
        </div>

        {/* members strip */}
        {memberList.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {memberList.slice(0, 12).map((m) => (
              <span
                key={m.id}
                title={`${m.username}${m.role !== GroupMemberRole.Member ? ` · ${GroupMemberRoleLabel[m.role]}` : ''}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] py-1 pl-1 pr-2.5 ring-1 ring-white/5"
              >
                <Avatar name={m.username} src={m.profilePictureUrl} size="xs" />
                <span className="text-xs text-white/70">{m.username}</span>
                {m.role !== GroupMemberRole.Member && (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-reel-red">
                    {GroupMemberRoleLabel[m.role]}
                  </span>
                )}
              </span>
            ))}
            {memberList.length > 12 && (
              <span className="text-xs text-white/40">+{memberList.length - 12} more</span>
            )}
          </div>
        )}
      </motion.header>

      {/* composer (members only) */}
      <div className="mt-6">
        {isMember ? (
          <PostComposer groupId={g.id} />
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-noir-100/40 px-5 py-4 text-center text-sm text-white/55">
            Join this group to post, comment, and react.
          </div>
        )}
      </div>

      {/* feed */}
      <div className="mt-6 space-y-4">
        {posts.isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)
        ) : posts.isError ? (
          <EmptyState title="Couldn’t load posts" description="Please try again in a moment." />
        ) : (posts.data?.length ?? 0) === 0 ? (
          <EmptyState title="No posts yet" description={isMember ? 'Be the first to post something.' : 'Nothing here yet.'} />
        ) : (
          posts.data!.map((p) => <PostCard key={p.id} post={p} groupId={g.id} canModerate={canModerate} />)
        )}
      </div>

      {canEditGroup && <CreateGroupModal open={editing} onClose={() => setEditing(false)} group={g} />}
    </div>
  );
}

function BackLink() {
  return (
    <Link
      to={paths.groups}
      className="inline-flex items-center gap-1.5 text-sm text-white/50 transition-colors hover:text-white"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
        <path d="M15 18l-6-6 6-6v12z" />
      </svg>
      All groups
    </Link>
  );
}
