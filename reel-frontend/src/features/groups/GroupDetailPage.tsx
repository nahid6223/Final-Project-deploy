import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton, Modal } from '@/components/ui';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import { groupsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import { GroupMemberRole, GroupVisibility } from '@/types/enums';
import type { GetGroupMemberDto, Guid } from '@/types/api';
import GroupChat from './GroupChat';
import { useGroup, useGroupMembers, useJoinGroup, useLeaveGroup, useChangeRole, useRemoveMember } from './hooks';

const roleLabel: Record<GroupMemberRole, string> = {
  [GroupMemberRole.Owner]: 'Owner',
  [GroupMemberRole.Moderator]: 'Moderator',
  [GroupMemberRole.Member]: 'Member',
};

export default function GroupDetailPage() {
  const { id } = useParams<{ id: Guid }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const currentUserId = useCurrentUserId();

  const group = useGroup(id);
  const members = useGroupMembers(id);
  const join = useJoinGroup(id);
  const leave = useLeaveGroup(id);
  const changeRole = useChangeRole(id);
  const removeMember = useRemoveMember(id);

  const [invite, setInvite] = useState<string | null>(null);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);

  const inviteMut = useMutation({
    mutationFn: (regenerate: boolean) => (regenerate ? groupsService.regenerateInvite(id!) : groupsService.getInvite(id!)),
    onSuccess: (r) => setInvite(r.code),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not load invite.'),
  });

  const deleteMut = useMutation({
    mutationFn: () => groupsService.remove(id!),
    onSuccess: () => {
      toast.success('Group deleted.');
      qc.invalidateQueries({ queryKey: ['groups'] });
      navigate(paths.groups);
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete group.'),
  });

  const g = group.data;

  if (group.isLoading) return <div className="mx-auto max-w-3xl px-6 pt-16"><div className="h-40 animate-pulse rounded-2xl bg-white/5" /></div>;
  if (group.isError || !g) return <div className="mx-auto max-w-3xl px-6 pt-16"><EmptyState title="Group not found" description="This group doesn’t exist or is private." /></div>;

  const myRole = g.myRole ?? null;
  const isOwner = myRole === GroupMemberRole.Owner;
  const canManage = myRole === GroupMemberRole.Owner || myRole === GroupMemberRole.Moderator;

  const inviteUrl = invite ? `${window.location.origin}${paths.groupInvite(invite)}` : '';

  const canRemove = (m: GetGroupMemberDto) => {
    if (m.userId === currentUserId || m.role === GroupMemberRole.Owner) return false;
    if (isOwner) return true;
    // Moderators can remove regular members only.
    return myRole === GroupMemberRole.Moderator && m.role === GroupMemberRole.Member;
  };

  return (
    <div className="mx-auto max-w-3xl px-6 pb-16">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex items-start gap-4 pt-8">
        <Avatar name={g.name} src={g.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white sm:text-4xl">{g.name}</h1>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide', g.visibility === GroupVisibility.Private ? 'bg-white/10 text-white/60' : 'bg-emerald-400/10 text-emerald-300')}>
              {g.visibility === GroupVisibility.Private ? 'Private' : 'Public'}
            </span>
          </div>
          <p className="mt-1 text-sm text-white/40">{g.memberCount} member{g.memberCount === 1 ? '' : 's'} · by {g.ownerUsername}</p>
          {g.description && <p className="mt-3 text-sm leading-relaxed text-white/70">{g.description}</p>}
        </div>
      </motion.div>

      {/* Membership actions */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {!g.isMember && g.visibility === GroupVisibility.Public && (
          <ShinyButton onClick={() => join.mutate(undefined, { onSuccess: () => toast.success('Joined!') })} disabled={join.isPending}>
            {join.isPending ? 'Joining…' : 'Join Group'}
          </ShinyButton>
        )}
        {g.isMember && !isOwner && (
          <button onClick={() => leave.mutate(undefined, { onSuccess: () => toast.success('Left group.') })} disabled={leave.isPending}
            className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50">
            {leave.isPending ? 'Leaving…' : 'Leave Group'}
          </button>
        )}
        {isOwner && (
          <button onClick={() => setConfirmDeleteGroup(true)} disabled={deleteMut.isPending}
            className="rounded-full border border-reel-red/50 bg-reel-red/10 px-5 py-2 text-sm font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20 disabled:opacity-50">
            Delete Group
          </button>
        )}
      </div>

      {/* Confirm group deletion */}
      <Modal
        open={confirmDeleteGroup}
        onClose={() => !deleteMut.isPending && setConfirmDeleteGroup(false)}
        title="Delete group"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmDeleteGroup(false)} disabled={deleteMut.isPending}>Keep group</ShinyButton>
            <ShinyButton variant="solid" size="sm" onClick={() => deleteMut.mutate()} disabled={deleteMut.isPending}>
              {deleteMut.isPending ? 'Deleting…' : 'Delete permanently'}
            </ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Permanently delete <span className="font-semibold text-white">{g.name}</span>? All messages and membership are
          removed and this can’t be undone.
        </p>
      </Modal>

      {/* Invite (owner/moderator) */}
      {canManage && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-noir-100/50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-white">Invite link</p>
              <p className="text-xs text-white/45">Share this to let people join{g.visibility === GroupVisibility.Private ? ' this private group' : ''}.</p>
            </div>
            {!invite && (
              <ShinyButton size="sm" onClick={() => inviteMut.mutate(false)} disabled={inviteMut.isPending}>
                {inviteMut.isPending ? '…' : 'Show link'}
              </ShinyButton>
            )}
          </div>
          {invite && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-white/70">{inviteUrl}</code>
              <button onClick={() => { navigator.clipboard?.writeText(inviteUrl); toast.success('Copied!'); }}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/70 transition-colors hover:text-white">Copy</button>
              <button onClick={() => inviteMut.mutate(true)} disabled={inviteMut.isPending}
                className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/60 transition-colors hover:text-white disabled:opacity-50">Regenerate</button>
            </div>
          )}
        </div>
      )}

      {/* Chat (members only) */}
      {g.isMember && (
        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">Chat</h2>
          <GroupChat groupId={g.id} myUserId={currentUserId} canModerate={canManage} />
        </section>
      )}

      {/* Members */}
      <section className="mt-8">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">Members</h2>
        {members.isLoading ? (
          <div className="h-20 animate-pulse rounded-xl bg-white/5" />
        ) : (
          <div className="space-y-1.5">
            {(members.data ?? []).map((m) => (
              <div key={m.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-noir-100/40 p-2.5">
                <Avatar name={m.username} src={m.profilePictureUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white/90">{m.username}</p>
                  <p className="text-xs text-white/40">{roleLabel[m.role]}</p>
                </div>
                {/* Owner-only promote/demote (not on the owner row) */}
                {isOwner && m.role !== GroupMemberRole.Owner && (
                  <button
                    onClick={() =>
                      changeRole.mutate({
                        userId: m.userId,
                        dto: { newRole: m.role === GroupMemberRole.Moderator ? GroupMemberRole.Member : GroupMemberRole.Moderator },
                      })
                    }
                    disabled={changeRole.isPending}
                    className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:text-white disabled:opacity-50"
                  >
                    {m.role === GroupMemberRole.Moderator ? 'Demote' : 'Make Mod'}
                  </button>
                )}
                {canRemove(m) && (
                  <button onClick={() => removeMember.mutate(m.userId)} disabled={removeMember.isPending}
                    className="rounded-md border border-reel-red/40 px-2.5 py-1 text-xs font-medium text-reel-red-soft transition-colors hover:bg-reel-red/10 disabled:opacity-50">
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
