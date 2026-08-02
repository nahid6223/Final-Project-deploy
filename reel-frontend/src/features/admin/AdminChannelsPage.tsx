import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShinyButton, TextField } from '@/components/ui';
import { channelsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useAuth } from '@/hooks/useAuth';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';

export default function AdminChannelsPage() {
  const qc = useQueryClient();
  const { isAdmin } = useAuth();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  // Pending + approved lists are only needed by Admins (review + recommend).
  const pending = useQuery({ queryKey: ['channels-pending'], queryFn: () => channelsService.pending(), enabled: isAdmin });
  const channels = useQuery({ queryKey: ['channels'], queryFn: () => channelsService.list(), enabled: isAdmin });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['channels'] });
    qc.invalidateQueries({ queryKey: ['channels-pending'] });
  };

  const proposeMut = useMutation({
    mutationFn: () => channelsService.propose({ name: name.trim(), description: description.trim() || null }),
    onSuccess: () => {
      toast.success('Channel proposed — pending admin review.');
      setName('');
      setDescription('');
      invalidate();
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not propose channel.'),
  });
  const approveMut = useMutation({
    mutationFn: (id: string) => channelsService.approve(id),
    onSuccess: () => { toast.success('Channel approved.'); invalidate(); },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not approve.'),
  });
  const rejectMut = useMutation({
    mutationFn: (id: string) => channelsService.reject(id),
    onSuccess: () => { toast.success('Channel rejected.'); invalidate(); },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not reject.'),
  });
  const recMut = useMutation({
    mutationFn: (id: string) => channelsService.recommend(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channels'] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update.'),
  });

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-white">Channels</h2>
        <p className="mt-1 text-sm text-white/50">Propose new channels{isAdmin ? ', review proposals, and mark channels as recommended.' : ' for an admin to review.'}</p>
      </div>

      {/* Propose (Admin + Moderator) */}
      <section className="rounded-2xl border border-white/10 bg-noir-100/50 p-6">
        <h3 className="text-lg font-semibold text-white">Propose a channel</h3>
        <p className="mt-1 text-sm text-white/50">New channels go live after an admin approves them.</p>
        <div className="mt-4 space-y-4">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tournament News" />
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-white/70">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="What is this channel about?"
              className="w-full resize-y rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white/85 placeholder:text-white/30 focus:border-reel-red/50 focus:outline-none focus:ring-1 focus:ring-reel-red/40"
            />
          </div>
          <div className="flex justify-end">
            <ShinyButton onClick={() => proposeMut.mutate()} disabled={proposeMut.isPending || name.trim().length === 0}>
              {proposeMut.isPending ? 'Submitting…' : 'Submit for review'}
            </ShinyButton>
          </div>
        </div>
      </section>

      {/* Pending review (Admin only) */}
      {isAdmin && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">Pending review</h3>
          {pending.isLoading ? (
            <div className="h-16 animate-pulse rounded-xl bg-white/5" />
          ) : (pending.data?.length ?? 0) === 0 ? (
            <p className="rounded-xl border border-white/10 bg-noir-100/40 px-4 py-6 text-center text-sm text-white/40">No pending proposals.</p>
          ) : (
            <div className="space-y-2">
              {pending.data!.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-4 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">{c.name}</p>
                    <p className="truncate text-xs text-white/50">{c.description || 'No description'} · by {c.createdByUsername}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => approveMut.mutate(c.id)} disabled={approveMut.isPending} className="rounded-full border border-emerald-400/50 bg-emerald-400/10 px-4 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-400/20 disabled:opacity-50">Approve</button>
                    <button onClick={() => rejectMut.mutate(c.id)} disabled={rejectMut.isPending} className="rounded-full border border-white/15 px-4 py-1.5 text-xs font-medium text-white/60 transition-colors hover:text-white disabled:opacity-50">Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Approved channels — Recommend toggle (Admin only) */}
      {isAdmin && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">Approved channels</h3>
          {channels.isLoading ? (
            <div className="h-16 animate-pulse rounded-xl bg-white/5" />
          ) : (channels.data?.length ?? 0) === 0 ? (
            <p className="rounded-xl border border-white/10 bg-noir-100/40 px-4 py-6 text-center text-sm text-white/40">No approved channels yet.</p>
          ) : (
            <div className="space-y-2">
              {channels.data!.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-noir-100/50 p-4">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-white">
                      {c.name}
                      {c.isRecommended && <span className="ml-2 rounded-full bg-reel-red/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-reel-red-soft">Recommended</span>}
                    </p>
                    <p className="text-xs text-white/40">{c.subscribersCount} subscriber{c.subscribersCount === 1 ? '' : 's'}</p>
                  </div>
                  <button
                    onClick={() => recMut.mutate(c.id)}
                    disabled={recMut.isPending}
                    className={cn(
                      'shrink-0 rounded-full border px-4 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
                      c.isRecommended ? 'border-white/15 text-white/60 hover:text-white' : 'border-reel-red/50 text-reel-red-soft hover:bg-reel-red/10',
                    )}
                  >
                    {c.isRecommended ? 'Unrecommend' : 'Recommend'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
