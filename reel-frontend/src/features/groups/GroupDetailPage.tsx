import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ShinyButton, Modal } from '@/components/ui';
import Avatar from '@/components/common/Avatar';
import EmptyState from '@/components/common/EmptyState';
import { groupsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import { GroupMemberRole, GroupVisibility } from '@/types/enums';
import type { Guid } from '@/types/api';
import GroupChat from './GroupChat';
import GroupManagePanel from './GroupManagePanel';
import GroupMembersPanel from './GroupMembersPanel';
import { useGroup, useJoinGroup, useLeaveGroup } from './hooks';

export default function GroupDetailPage() {
  const { id } = useParams<{ id: Guid }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const currentUserId = useCurrentUserId();
  const { isAdmin } = useAuth(); // site-wide Admin can manage any group

  const group = useGroup(id);
  const join = useJoinGroup(id);
  const leave = useLeaveGroup(id);

  const [invite, setInvite] = useState<string | null>(null);
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false); // "Manage Group" modal
  const [membersDrawerOpen, setMembersDrawerOpen] = useState(false); // mobile sidebar drawer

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

  if (group.isLoading) return <div className="mx-auto max-w-6xl px-6 pt-16"><div className="h-40 animate-pulse rounded-2xl bg-white/5" /></div>;
  if (group.isError || !g) return <div className="mx-auto max-w-6xl px-6 pt-16"><EmptyState title="Group not found" description="This group doesn’t exist or is private." /></div>;

  const myRole = g.myRole ?? null;
  const isOwner = myRole === GroupMemberRole.Owner;
  const canManage = myRole === GroupMemberRole.Owner || myRole === GroupMemberRole.Moderator;
  const canManageGroup = canManage || isAdmin; // gate the "Manage Group" entry point

  const banUntil = g.myBanUntil ? new Date(g.myBanUntil) : null;
  const isBanned = !!banUntil && banUntil.getTime() > Date.now();

  const inviteUrl = invite ? `${window.location.origin}${paths.groupInvite(invite)}` : '';

  // Sidebar body — reused verbatim by the desktop column and the mobile drawer.
  const sidebarContent = (
    <div className="space-y-5">
      {canManageGroup && (
        <button
          onClick={() => setSettingsOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] px-4 py-3 text-sm font-semibold text-amber-100 transition-colors hover:bg-amber-300/[0.12]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
          Manage Group
        </button>
      )}

      <GroupMembersPanel groupId={g.id} myRole={myRole} currentUserId={currentUserId} />
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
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
          <button onClick={() => setConfirmLeave(true)} disabled={leave.isPending}
            className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50">
            {leave.isPending ? 'Leaving…' : 'Leave Group'}
          </button>
        )}
      </div>

      {/* Main area: two-column (chat + sidebar) for members, members-only view otherwise */}
      {g.isMember ? (
        <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Left column — chat */}
          <div className="min-w-0 flex-1">
            {/* Mobile-only chat header: desktop drops it so the chat frame lines up
                with the sidebar's Manage Group button at the same y. */}
            <div className="mb-3 flex items-center justify-between lg:hidden">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-white/40">Chat</h2>
              {/* Mobile: open the members/manage sidebar as a drawer */}
              <button
                onClick={() => setMembersDrawerOpen(true)}
                className="flex items-center gap-1.5 rounded-full border border-white/15 px-3 py-1.5 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white lg:hidden"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" />
                </svg>
                Members
                <span className="text-white/40">{g.memberCount}</span>
              </button>
            </div>
            <GroupChat
              groupId={g.id}
              myUserId={currentUserId}
              canModerate={canManage}
              bannedAt={isBanned ? (g.myBannedAt ?? null) : null}
              bannedUntil={isBanned ? (g.myBanUntil ?? null) : null}
            />
          </div>

          {/* Right column — sticky, independently scrollable sidebar (desktop) */}
          <aside className="hidden lg:block lg:w-[300px] lg:shrink-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:pr-1 xl:w-[320px]">
            {sidebarContent}
          </aside>
        </div>
      ) : (
        // Non-members can't see chat — surface the roster on its own.
        <div className="mt-8 max-w-md">
          <GroupMembersPanel groupId={g.id} myRole={myRole} currentUserId={currentUserId} />
        </div>
      )}

      {/* Mobile drawer: slides the sidebar (Manage + Members) in from the right */}
      <AnimatePresence>
        {membersDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] lg:hidden"
          >
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMembersDrawerOpen(false)} aria-hidden />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 34 }}
              className="absolute right-0 top-0 flex h-full w-[86%] max-w-[340px] flex-col overflow-y-auto border-l border-white/10 bg-noir-100/95 p-4 shadow-2xl backdrop-blur"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-semibold uppercase tracking-wide text-white/40">Group</span>
                <button
                  onClick={() => setMembersDrawerOpen(false)}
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

      {/* Manage Group — group settings + moderation + danger zone (Owner/Moderator/Admin) */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Group Settings" size="lg">
        <div className="space-y-8">
          {/* Invite (owner/moderator) */}
          {canManage && (
            <section>
              <p className="text-sm font-semibold text-white">Invite link</p>
              <p className="text-xs text-white/45">Share this to let people join{g.visibility === GroupVisibility.Private ? ' this private group' : ''}.</p>
              <div className="mt-3">
                {!invite ? (
                  <ShinyButton size="sm" onClick={() => inviteMut.mutate(false)} disabled={inviteMut.isPending}>
                    {inviteMut.isPending ? '…' : 'Show link'}
                  </ShinyButton>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-xs text-white/70">{inviteUrl}</code>
                    <button onClick={() => { navigator.clipboard?.writeText(inviteUrl); toast.success('Copied!'); }}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/70 transition-colors hover:text-white">Copy</button>
                    <button onClick={() => inviteMut.mutate(true)} disabled={inviteMut.isPending}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-white/60 transition-colors hover:text-white disabled:opacity-50">Regenerate</button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Moderation (owner/moderator/admin) */}
          {canManageGroup && <GroupManagePanel groupId={g.id} />}

          {/* Danger zone (owner) */}
          {isOwner && (
            <section className="rounded-2xl border border-reel-red/25 bg-reel-red/[0.04] p-5">
              <p className="text-sm font-semibold text-reel-red-soft">Danger zone</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-white/50">Deleting the group removes all messages and membership. This can’t be undone.</p>
                <button onClick={() => setConfirmDeleteGroup(true)} disabled={deleteMut.isPending}
                  className="shrink-0 rounded-full border border-reel-red/50 bg-reel-red/10 px-5 py-2 text-sm font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20 disabled:opacity-50">
                  Delete Group
                </button>
              </div>
            </section>
          )}
        </div>
      </Modal>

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

      {/* Confirm leaving the group */}
      <Modal
        open={confirmLeave}
        onClose={() => !leave.isPending && setConfirmLeave(false)}
        title="Leave group"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmLeave(false)} disabled={leave.isPending}>Cancel</ShinyButton>
            <ShinyButton
              variant="solid"
              size="sm"
              disabled={leave.isPending}
              onClick={() => leave.mutate(undefined, {
                onSuccess: () => { toast.success('Left group.'); setConfirmLeave(false); },
              })}
            >
              {leave.isPending ? 'Leaving…' : 'Leave'}
            </ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Leave <span className="font-semibold text-white">{g.name}</span>? You’ll need to rejoin to see messages again.
        </p>
      </Modal>
    </div>
  );
}
