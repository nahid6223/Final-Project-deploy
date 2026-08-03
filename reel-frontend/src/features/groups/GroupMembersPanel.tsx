import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Avatar from '@/components/common/Avatar';
import TierBadge from '@/components/common/TierBadge';
import { Modal, ShinyButton } from '@/components/ui';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import { GroupMemberRole } from '@/types/enums';
import type { GetGroupMemberDto, Guid } from '@/types/api';
import { useGroupMembers, useChangeRole, useRemoveMember, useWarnMember, useBanMember } from './hooks';

const DURATION_OPTIONS: { label: string; minutes: number }[] = [
  { label: '1 minute', minutes: 1 },
  { label: '1 hour', minutes: 60 },
  { label: '6 hours', minutes: 360 },
  { label: '1 day', minutes: 1440 },
  { label: '3 days', minutes: 4320 },
  { label: '1 week', minutes: 10080 },
  { label: '30 days', minutes: 43200 },
];

// Role → badge + card-accent styling (Red Noir: gold owner, crimson mod, muted member).
const ROLE_STYLES: Record<GroupMemberRole, { label: string; badge: string; accent: string }> = {
  [GroupMemberRole.Owner]: {
    label: 'Owner',
    badge: 'bg-amber-400/10 text-amber-300 ring-1 ring-amber-400/30',
    accent: 'border-l-2 border-l-amber-400/60',
  },
  [GroupMemberRole.Moderator]: {
    label: 'Moderator',
    badge: 'bg-reel-red/10 text-reel-red-soft ring-1 ring-reel-red/30',
    accent: 'border-l-2 border-l-reel-red/50',
  },
  [GroupMemberRole.Member]: {
    label: 'Member',
    badge: 'bg-white/5 text-white/45 ring-1 ring-white/10',
    accent: 'border-l-2 border-l-transparent',
  },
};

type MenuAction = { kind: 'warn' | 'ban' | 'kick'; member: GetGroupMemberDto };

export default function GroupMembersPanel({
  groupId,
  myRole,
  currentUserId,
}: {
  groupId: Guid;
  myRole: GroupMemberRole | null;
  currentUserId: string | null;
}) {
  const { isAdmin } = useAuth(); // site-wide Admin can moderate any group
  const members = useGroupMembers(groupId);

  const changeRole = useChangeRole(groupId);
  const removeMember = useRemoveMember(groupId);
  const warn = useWarnMember(groupId);
  const ban = useBanMember(groupId);

  // The kebab menu renders through a portal (see below) so the sidebar's
  // overflow-y-auto container can't clip it. We anchor it to the trigger's
  // viewport rect: `top` for downward, `bottom` for upward (near the viewport edge).
  const [menu, setMenu] = useState<{ member: GetGroupMemberDto; left: number; top?: number; bottom?: number; up: boolean } | null>(null);
  const [action, setAction] = useState<MenuAction | null>(null);
  const [reason, setReason] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(1440);
  const [showMembers, setShowMembers] = useState(false); // plain members collapsed by default

  const isOwner = myRole === GroupMemberRole.Owner;
  const isGroupMod = myRole === GroupMemberRole.Moderator;
  const isSuper = isOwner || isAdmin; // Owner-level authority (group owner or site admin)

  const onError = (e: unknown) => toast.error(extractApiError(e).message ?? 'Something went wrong.');

  /* -------- per-member permissions (mirror the server's rules) -------- */
  const isSelf = (m: GetGroupMemberDto) => m.userId === currentUserId;
  // Owner/site-admin can act on mods + members; a group moderator only on plain members.
  const canActAsMod = (m: GetGroupMemberDto) =>
    !isSelf(m) && m.role !== GroupMemberRole.Owner && (isSuper || (isGroupMod && m.role === GroupMemberRole.Member));
  const canManageRole = (m: GetGroupMemberDto) => isSuper && !isSelf(m) && m.role !== GroupMemberRole.Owner;
  const canWarn = canActAsMod;
  const canKick = canActAsMod;
  const canBan = (m: GetGroupMemberDto) => canActAsMod(m) && m.isBannable;
  const hasMenu = (m: GetGroupMemberDto) => canManageRole(m) || canWarn(m) || canKick(m) || canBan(m);

  // Position the portal menu from the trigger's rect, flipping upward when it would
  // run past the bottom of the viewport. Toggles closed if the same trigger is re-clicked.
  const MENU_W = 176; // matches w-44
  const openMenu = (e: React.MouseEvent<HTMLButtonElement>, m: GetGroupMemberDto) => {
    if (menu?.member.id === m.id) { setMenu(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const itemCount = [canManageRole(m), canWarn(m), canBan(m), canKick(m)].filter(Boolean).length;
    const estHeight = itemCount * 34 + 8;
    const up = window.innerHeight - r.bottom < estHeight + 12;
    setMenu({
      member: m,
      left: Math.max(8, r.right - MENU_W),
      top: up ? undefined : r.bottom + 6,
      bottom: up ? window.innerHeight - r.top + 6 : undefined,
      up,
    });
  };

  // A portal-anchored menu goes stale if the page/sidebar scrolls or resizes — close it.
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [menu]);

  /* --------------------------------- actions -------------------------------- */
  const openAction = (kind: MenuAction['kind'], member: GetGroupMemberDto) => {
    setMenu(null);
    setAction({ kind, member });
    setReason('');
    setDurationMinutes(1440);
  };
  const closeAction = () => { setAction(null); setReason(''); };

  const toggleRole = (m: GetGroupMemberDto) => {
    setMenu(null);
    changeRole.mutate(
      { userId: m.userId, dto: { newRole: m.role === GroupMemberRole.Moderator ? GroupMemberRole.Member : GroupMemberRole.Moderator } },
      { onSuccess: () => toast.success(m.role === GroupMemberRole.Moderator ? 'Demoted to member.' : 'Promoted to moderator.'), onError },
    );
  };

  const submitAction = () => {
    if (!action) return;
    const targetUserId = action.member.userId;
    if (action.kind === 'warn') {
      if (!reason.trim()) return;
      warn.mutate({ targetUserId, reason: reason.trim(), reportId: null },
        { onSuccess: () => { toast.success('Warning issued.'); closeAction(); }, onError });
    } else if (action.kind === 'ban') {
      ban.mutate({ targetUserId, durationMinutes, reason: reason.trim() || null, reportId: null },
        { onSuccess: () => { toast.success('Member banned.'); closeAction(); }, onError });
    } else {
      removeMember.mutate(targetUserId,
        { onSuccess: () => { toast.success('Member removed.'); closeAction(); }, onError });
    }
  };

  const actionBusy = warn.isPending || ban.isPending || removeMember.isPending;

  const all = members.data ?? [];
  const owners = all.filter((m) => m.role === GroupMemberRole.Owner);
  const mods = all.filter((m) => m.role === GroupMemberRole.Moderator);
  const regulars = all.filter((m) => m.role === GroupMemberRole.Member);

  const renderCard = (m: GetGroupMemberDto) => {
    const style = ROLE_STYLES[m.role];
    const menuOpen = menu?.member.id === m.id;
    return (
      <div key={m.id} className={cn('flex items-center gap-3 rounded-xl border border-white/5 bg-noir-100/40 p-2.5', style.accent)}>
        <Avatar name={m.username} src={m.profilePictureUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-medium text-white/90">
              {m.username}
              {isSelf(m) && <span className="ml-1.5 text-xs font-normal text-white/30">(you)</span>}
            </p>
            <TierBadge tier={m.subscriptionTier} className="shrink-0" />
          </div>
          <span className={cn('mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', style.badge)}>
            {style.label}
          </span>
        </div>

        {hasMenu(m) && (
          <button
            type="button"
            aria-label="Member actions"
            onClick={(e) => openMenu(e, m)}
            className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/40 transition-colors hover:bg-white/10 hover:text-white',
              menuOpen && 'bg-white/10 text-white')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><circle cx="12" cy="5" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="12" cy="19" r="1.6" /></svg>
          </button>
        )}
      </div>
    );
  };

  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">
        Members <span className="text-white/25">({all.length})</span>
      </h2>

      {members.isLoading ? (
        <div className="h-20 animate-pulse rounded-xl bg-white/5" />
      ) : (
        <div className="space-y-5">
          {owners.length > 0 && (
            <div>
              <SectionHeader label="Owner" count={owners.length} />
              <div className="space-y-1.5">{owners.map(renderCard)}</div>
            </div>
          )}
          {mods.length > 0 && (
            <div>
              <SectionHeader label="Moderators" count={mods.length} />
              <div className="space-y-1.5">{mods.map(renderCard)}</div>
            </div>
          )}
          {/* Plain members are collapsed by default — Owner/Moderators stay visible above. */}
          {regulars.length === 0 ? (
            <div>
              <SectionHeader label="Members" count={0} />
              <p className="text-sm text-white/30">No members yet.</p>
            </div>
          ) : showMembers ? (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-white/30">Members — {regulars.length}</p>
                <button
                  type="button"
                  onClick={() => setShowMembers(false)}
                  className="text-[11px] font-medium text-white/40 transition-colors hover:text-white/75"
                >
                  Hide
                </button>
              </div>
              <div className="space-y-1.5">{regulars.map(renderCard)}</div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowMembers(true)}
              className="w-full rounded-xl border border-white/10 bg-noir-100/40 px-3 py-2.5 text-sm font-medium text-white/60 transition-colors hover:border-white/20 hover:text-white/85"
            >
              Show all members ({regulars.length})
            </button>
          )}
        </div>
      )}

      {/* Kebab actions — portaled to <body> so the sidebar's scroll container never clips it. */}
      {menu && createPortal(
        <>
          <div className="fixed inset-0 z-[80]" onClick={() => setMenu(null)} />
          <AnimatePresence>
            <motion.div
              key={menu.member.id}
              initial={{ opacity: 0, y: menu.up ? 6 : -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              style={{ position: 'fixed', left: menu.left, top: menu.top, bottom: menu.bottom }}
              className="z-[81] w-44 overflow-hidden rounded-xl border border-white/10 bg-noir-200 p-1 shadow-2xl"
            >
              {canManageRole(menu.member) && (
                <MenuItem onClick={() => toggleRole(menu.member)}>
                  {menu.member.role === GroupMemberRole.Moderator ? 'Demote to member' : 'Make moderator'}
                </MenuItem>
              )}
              {canWarn(menu.member) && <MenuItem onClick={() => openAction('warn', menu.member)} tone="amber">Warn</MenuItem>}
              {canBan(menu.member) && <MenuItem onClick={() => openAction('ban', menu.member)} tone="red">Ban</MenuItem>}
              {canKick(menu.member) && <MenuItem onClick={() => openAction('kick', menu.member)} tone="red">Kick from group</MenuItem>}
            </motion.div>
          </AnimatePresence>
        </>,
        document.body,
      )}

      {/* Warn / Ban / Kick modal */}
      <Modal
        open={!!action}
        onClose={closeAction}
        title={
          action?.kind === 'ban' ? `Ban ${action?.member.username}`
            : action?.kind === 'kick' ? `Kick ${action?.member.username}`
            : `Warn ${action?.member.username}`
        }
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={closeAction} disabled={actionBusy}>Cancel</ShinyButton>
            <ShinyButton
              variant="solid"
              size="sm"
              disabled={actionBusy || (action?.kind === 'warn' && !reason.trim())}
              onClick={submitAction}
            >
              {actionBusy ? 'Working…' : action?.kind === 'ban' ? 'Ban member' : action?.kind === 'kick' ? 'Kick member' : 'Issue warning'}
            </ShinyButton>
          </>
        }
      >
        {action?.kind === 'kick' ? (
          <p className="text-sm text-white/70">
            Remove <span className="font-semibold text-white">{action.member.username}</span> from the group? They can rejoin later if the group allows it.
          </p>
        ) : (
          <div className="space-y-3">
            {action?.kind === 'ban' && (
              <label className="block text-sm text-white/70">
                Duration
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-noir-100 px-3 py-2 text-sm text-white/85 focus:border-reel-red/50 focus:outline-none"
                >
                  {DURATION_OPTIONS.map((o) => (
                    <option key={o.minutes} value={o.minutes}>{o.label}</option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-sm text-white/70">
              {action?.kind === 'ban' ? 'Reason (optional)' : 'Reason'}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder="Reason…"
                className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
              />
            </label>
          </div>
        )}
      </Modal>
    </section>
  );
}

function SectionHeader({ label, count }: { label: string; count: number }) {
  return (
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-white/30">
      {label} — {count}
    </p>
  );
}

function MenuItem({ children, onClick, tone }: { children: React.ReactNode; onClick: () => void; tone?: 'amber' | 'red' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'block w-full rounded-lg px-3 py-1.5 text-left text-xs font-medium transition-colors hover:bg-white/10',
        tone === 'red' ? 'text-reel-red-soft' : tone === 'amber' ? 'text-amber-200' : 'text-white/80',
      )}
    >
      {children}
    </button>
  );
}
