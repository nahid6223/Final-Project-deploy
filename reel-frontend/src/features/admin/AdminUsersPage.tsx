import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { TextField, Modal } from '@/components/ui';
import PaginationBar from '@/components/common/PaginationBar';
import EmptyState from '@/components/common/EmptyState';
import { adminUsersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import type { AdminUserListItemDto, Guid } from '@/types/api';

const PAGE_SIZE = 20;

function RoleBadge({ role }: { role: string }) {
  const styles =
    role === 'Admin'
      ? 'border-reel-red/50 bg-reel-red/15 text-reel-red-soft'
      : role === 'Moderator'
        ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
        : 'border-white/10 bg-white/5 text-white/60';
  return <span className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium', styles)}>{role}</span>;
}

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const { user, isAdmin } = useAuth();

  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [confirmUser, setConfirmUser] = useState<AdminUserListItemDto | null>(null);
  const [confirmModerator, setConfirmModerator] = useState<AdminUserListItemDto | null>(null);

  // Debounce the search box and reset to page 1 on a new query.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(term.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [term]);

  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['admin-users', search, page],
    queryFn: () => adminUsersService.list({ search: search || undefined, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const moderatorMutation = useMutation({
    mutationFn: ({ userId, isModerator }: { userId: Guid; isModerator: boolean }) =>
      adminUsersService.setModerator(userId, isModerator),
    onSuccess: (_r, v) => {
      toast.success(v.isModerator ? 'Moderator role granted.' : 'Moderator role removed.');
      setConfirmModerator(null);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update role.'),
  });

  const deactivateMutation = useMutation({
    mutationFn: (userId: Guid) => adminUsersService.deactivate(userId),
    onSuccess: () => {
      toast.success('User deactivated.');
      setConfirmUser(null);
      qc.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not deactivate user.'),
  });

  const items = data?.items ?? [];
  const busy = moderatorMutation.isPending || deactivateMutation.isPending;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-white">User Management</h2>
        <p className="mt-1 text-sm text-white/50">Search users, manage the Moderator role, and deactivate accounts.</p>
      </div>

      <div className="mb-5 max-w-sm">
        <TextField
          placeholder="Search by username or email…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Search users"
        />
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white/5" />
      ) : isError ? (
        <EmptyState title="Couldn't load users" description="Please try again in a moment." />
      ) : items.length === 0 ? (
        <EmptyState title="No users found" description={search ? `No matches for “${search}”.` : 'No users yet.'} />
      ) : (
        <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Username</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((u) => {
                  const isSelf = u.id === user?.id;
                  const isAdminRow = u.role === 'Admin';
                  const isModerator = u.role === 'Moderator';
                  return (
                    <tr key={u.id} className={cn('transition-colors hover:bg-white/[0.02]', u.isDeleted && 'opacity-50')}>
                      <td className="px-4 py-3 font-medium text-white/90">{u.username}</td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-white/60" title={u.email}>{u.email}</td>
                      <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                      <td className="px-4 py-3">
                        <span className={cn('text-xs font-medium', u.isDeleted ? 'text-white/40' : 'text-emerald-400')}>
                          {u.isDeleted ? 'Deactivated' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {/* Grant/revoke Moderator — Admin only, never for Admin rows */}
                          {isAdmin && !isAdminRow && !u.isDeleted && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmModerator(u)}
                              className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
                            >
                              {isModerator ? 'Remove Moderator' : 'Make Moderator'}
                            </button>
                          )}
                          {/* Force-deactivate — Admin + Moderator, not self, not Admin rows */}
                          {!u.isDeleted && !isAdminRow && !isSelf && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmUser(u)}
                              className="rounded-md border border-reel-red/50 bg-reel-red/10 px-2.5 py-1 text-xs font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20 disabled:opacity-50"
                            >
                              Deactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-6" />
        </div>
      )}

      {/* Confirm deactivate */}
      <Modal
        open={!!confirmUser}
        onClose={() => !deactivateMutation.isPending && setConfirmUser(null)}
        title="Deactivate user"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmUser(null)}
              disabled={deactivateMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => confirmUser && deactivateMutation.mutate(confirmUser.id)}
              disabled={deactivateMutation.isPending}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deactivateMutation.isPending ? 'Deactivating…' : 'Deactivate'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          This will deactivate{' '}
          <span className="font-semibold text-white">{confirmUser?.username}</span>’s account — continue? Their email is
          anonymized and they can no longer sign in.
        </p>
      </Modal>

      {/* Confirm moderator role change */}
      <Modal
        open={!!confirmModerator}
        onClose={() => !moderatorMutation.isPending && setConfirmModerator(null)}
        title={confirmModerator?.role === 'Moderator' ? 'Remove Moderator role' : 'Grant Moderator role'}
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmModerator(null)}
              disabled={moderatorMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() =>
                confirmModerator &&
                moderatorMutation.mutate({
                  userId: confirmModerator.id,
                  isModerator: confirmModerator.role !== 'Moderator',
                })
              }
              disabled={moderatorMutation.isPending}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {moderatorMutation.isPending
                ? 'Saving…'
                : confirmModerator?.role === 'Moderator'
                  ? 'Remove Moderator'
                  : 'Make Moderator'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          {confirmModerator?.role === 'Moderator' ? (
            <>
              Remove the Moderator role from{' '}
              <span className="font-semibold text-white">{confirmModerator?.username}</span>? They’ll be notified to log
              out and back in for it to take effect.
            </>
          ) : (
            <>
              Grant the Moderator role to{' '}
              <span className="font-semibold text-white">{confirmModerator?.username}</span>? They’ll be notified to log
              out and back in for it to take effect.
            </>
          )}
        </p>
      </Modal>
    </div>
  );
}
