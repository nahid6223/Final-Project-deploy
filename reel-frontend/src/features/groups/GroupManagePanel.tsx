import { useState } from 'react';
import Avatar from '@/components/common/Avatar';
import { Modal, ShinyButton } from '@/components/ui';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { timeAgo } from '@/utils/time';
import { cn } from '@/utils/cn';
import type { GetGroupReportDto, GetGroupBanDto, Guid } from '@/types/api';
import {
  useGroupReports,
  useGroupWarnings,
  useGroupBans,
  useDismissReport,
  useWarnMember,
  useBanMember,
  useLiftBan,
} from './hooks';

// A member reaching this many warnings surfaces a ban suggestion (we flag, never auto-ban).
const WARN_THRESHOLD = 3;

const DURATION_OPTIONS: { label: string; minutes: number }[] = [
  { label: '1 minute', minutes: 1 },
  { label: '1 hour', minutes: 60 },
  { label: '6 hours', minutes: 360 },
  { label: '1 day', minutes: 1440 },
  { label: '3 days', minutes: 4320 },
  { label: '1 week', minutes: 10080 },
  { label: '30 days', minutes: 43200 },
];

/** Human "time left" until an ISO instant. */
function remaining(untilIso: string): string {
  const ms = new Date(untilIso).getTime() - Date.now();
  if (ms <= 0) return 'expiring…';
  const totalMinutes = Math.floor(ms / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${minutes}m left`;
}

type PendingAction =
  | { type: 'warn'; targetUserId: Guid; targetName: string; reportId?: Guid }
  | { type: 'ban'; targetUserId: Guid; targetName: string; reportId?: Guid };

export default function GroupManagePanel({ groupId }: { groupId: Guid }) {
  const reports = useGroupReports(groupId);
  const warnings = useGroupWarnings(groupId);
  const bans = useGroupBans(groupId);

  const dismiss = useDismissReport(groupId);
  const warn = useWarnMember(groupId);
  const ban = useBanMember(groupId);
  const lift = useLiftBan(groupId);

  const [action, setAction] = useState<PendingAction | null>(null);
  const [reason, setReason] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(1440);
  const [confirmLift, setConfirmLift] = useState<GetGroupBanDto | null>(null);

  const openAction = (a: PendingAction) => { setAction(a); setReason(''); setDurationMinutes(1440); };
  const closeAction = () => { setAction(null); setReason(''); };
  const onError = (e: unknown) => toast.error(extractApiError(e).message ?? 'Something went wrong.');

  const submitAction = () => {
    if (!action) return;
    if (action.type === 'warn') {
      if (!reason.trim()) return;
      warn.mutate(
        { targetUserId: action.targetUserId, reason: reason.trim(), reportId: action.reportId ?? null },
        { onSuccess: () => { toast.success('Warning issued.'); closeAction(); }, onError },
      );
    } else {
      ban.mutate(
        { targetUserId: action.targetUserId, durationMinutes, reason: reason.trim() || null, reportId: action.reportId ?? null },
        { onSuccess: () => { toast.success('Member banned.'); closeAction(); }, onError },
      );
    }
  };

  const dismissReport = (r: GetGroupReportDto) =>
    dismiss.mutate(r.id, { onSuccess: () => toast.success('Report dismissed.'), onError });

  const liftBan = (b: GetGroupBanDto) =>
    lift.mutate(b.id, { onSuccess: () => { toast.success('Ban lifted.'); setConfirmLift(null); }, onError });

  const pending = reports.data ?? [];
  const warnRows = warnings.data ?? [];
  const banRows = bans.data ?? [];
  const actionBusy = warn.isPending || ban.isPending;

  return (
    <div className="space-y-8 rounded-2xl border border-amber-300/20 bg-amber-300/[0.03] p-5">
      <div className="flex items-center gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-200/80">Manage · Moderation</h2>
      </div>

      {/* 1 — Pending reports */}
      <section>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/45">
          Pending reports{pending.length > 0 && <span className="ml-1.5 text-white/30">({pending.length})</span>}
        </h3>
        {reports.isLoading ? (
          <div className="h-16 animate-pulse rounded-xl bg-white/5" />
        ) : pending.length === 0 ? (
          <p className="text-sm text-white/35">No pending reports.</p>
        ) : (
          <div className="space-y-3">
            {pending.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/10 bg-noir-100/50 p-3.5">
                <div className="flex items-center gap-2 text-xs text-white/45">
                  <Avatar name={r.targetUsername} src={r.targetAvatarUrl} size="sm" />
                  <span>
                    <span className="font-medium text-white/85">{r.targetUsername}</span> reported by{' '}
                    <span className="text-white/70">{r.reporterUsername}</span> · {timeAgo(r.createdAt)}
                  </span>
                  {r.targetWarningCount > 0 && (
                    <span className={cn('ml-auto rounded-full px-2 py-0.5 text-[11px] font-semibold',
                      r.targetWarningCount >= WARN_THRESHOLD ? 'bg-reel-red/15 text-reel-red-soft' : 'bg-white/10 text-white/60')}>
                      {r.targetWarningCount} warning{r.targetWarningCount === 1 ? '' : 's'}
                    </span>
                  )}
                </div>

                {/* Reported message context */}
                {r.targetMessageId && (
                  <p className="mt-2.5 whitespace-pre-wrap rounded-lg border-l-2 border-amber-300/40 bg-black/20 px-3 py-2 text-xs text-white/60">
                    {r.targetMessageIsDeleted ? <span className="italic text-white/30">[message was deleted]</span> : r.targetMessageContent}
                  </p>
                )}

                <p className="mt-2.5 text-sm text-white/80"><span className="text-white/40">Reason: </span>{r.reason}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    onClick={() => dismissReport(r)}
                    disabled={dismiss.isPending}
                    className="rounded-md border border-white/15 px-3 py-1 text-xs font-medium text-white/60 transition-colors hover:text-white disabled:opacity-50"
                  >
                    Dismiss
                  </button>
                  <button
                    onClick={() => openAction({ type: 'warn', targetUserId: r.targetUserId, targetName: r.targetUsername, reportId: r.id })}
                    className="rounded-md border border-amber-300/40 px-3 py-1 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-300/10"
                  >
                    Warn
                  </button>
                  {r.targetIsBannable ? (
                    <button
                      onClick={() => openAction({ type: 'ban', targetUserId: r.targetUserId, targetName: r.targetUsername, reportId: r.id })}
                      className="rounded-md border border-reel-red/40 px-3 py-1 text-xs font-medium text-reel-red-soft transition-colors hover:bg-reel-red/10"
                    >
                      Ban
                    </button>
                  ) : (
                    <span className="self-center text-[11px] text-white/30">Can’t be banned (privileged role)</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2 — Warnings */}
      <section>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/45">Warnings</h3>
        {warnings.isLoading ? (
          <div className="h-12 animate-pulse rounded-xl bg-white/5" />
        ) : warnRows.length === 0 ? (
          <p className="text-sm text-white/35">No warnings issued.</p>
        ) : (
          <div className="space-y-1.5">
            {warnRows.map((w) => {
              const atThreshold = w.warningCount >= WARN_THRESHOLD && !w.isCurrentlyBanned && w.isBannable;
              return (
                <div key={w.userId} className="flex items-center gap-3 rounded-xl border border-white/5 bg-noir-100/40 p-2.5">
                  <Avatar name={w.username} src={w.profilePictureUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-white/90">
                      {w.username}
                      {w.isCurrentlyBanned && <span className="ml-2 rounded-full bg-reel-red/15 px-2 py-0.5 text-[10px] font-semibold text-reel-red-soft">Banned</span>}
                    </p>
                    <p className={cn('text-xs', atThreshold ? 'text-reel-red-soft' : 'text-white/40')}>
                      {w.warningCount} warning{w.warningCount === 1 ? '' : 's'}
                      {atThreshold && ' · reached 3 — consider a ban'}
                    </p>
                  </div>
                  {!w.isCurrentlyBanned && w.isBannable && (
                    <button
                      onClick={() => openAction({ type: 'ban', targetUserId: w.userId, targetName: w.username })}
                      className={cn('rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                        atThreshold
                          ? 'border-reel-red/50 bg-reel-red/10 text-reel-red-soft hover:bg-reel-red/20'
                          : 'border-white/15 text-white/60 hover:text-white')}
                    >
                      Ban
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3 — Banned members */}
      <section>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/45">Banned members</h3>
        {bans.isLoading ? (
          <div className="h-12 animate-pulse rounded-xl bg-white/5" />
        ) : banRows.length === 0 ? (
          <p className="text-sm text-white/35">No active bans.</p>
        ) : (
          <div className="space-y-1.5">
            {banRows.map((b) => (
              <div key={b.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-noir-100/40 p-2.5">
                <Avatar name={b.username} src={b.profilePictureUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white/90">{b.username}</p>
                  <p className="text-xs text-white/40">
                    <span className="text-amber-200/80">{remaining(b.bannedUntil)}</span>
                    {b.reason ? ` · ${b.reason}` : ''} · by {b.bannedByUsername}
                  </p>
                </div>
                <button
                  onClick={() => setConfirmLift(b)}
                  disabled={lift.isPending}
                  className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:text-white disabled:opacity-50"
                >
                  Lift ban
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Warn / Ban action modal */}
      <Modal
        open={!!action}
        onClose={closeAction}
        title={action?.type === 'ban' ? `Ban ${action?.targetName}` : `Warn ${action?.targetName}`}
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={closeAction} disabled={actionBusy}>Cancel</ShinyButton>
            <ShinyButton
              variant="solid"
              size="sm"
              disabled={actionBusy || (action?.type === 'warn' && !reason.trim())}
              onClick={submitAction}
            >
              {actionBusy ? 'Working…' : action?.type === 'ban' ? 'Ban member' : 'Issue warning'}
            </ShinyButton>
          </>
        }
      >
        <div className="space-y-3">
          {action?.type === 'ban' && (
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
            {action?.type === 'ban' ? 'Reason (optional)' : 'Reason'}
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Reason…"
              className="mt-1 w-full resize-y rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
            />
          </label>
        </div>
      </Modal>

      {/* Confirm lift ban */}
      <Modal
        open={!!confirmLift}
        onClose={() => setConfirmLift(null)}
        title="Lift ban"
        footer={
          <>
            <ShinyButton variant="ghost" size="sm" onClick={() => setConfirmLift(null)} disabled={lift.isPending}>Cancel</ShinyButton>
            <ShinyButton variant="solid" size="sm" disabled={lift.isPending} onClick={() => confirmLift && liftBan(confirmLift)}>
              {lift.isPending ? 'Lifting…' : 'Lift ban'}
            </ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Lift the ban on <span className="font-semibold text-white">{confirmLift?.username}</span>? They’ll be able to view and post in the chat again immediately.
        </p>
      </Modal>
    </div>
  );
}
