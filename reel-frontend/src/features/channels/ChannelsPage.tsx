import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import EmptyState from '@/components/common/EmptyState';
import { TextField } from '@/components/ui';
import { channelsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import type { GetChannelDto } from '@/types/api';

function ChannelCard({
  channel,
  onOpen,
  onToggleSub,
  busy,
}: {
  channel: GetChannelDto;
  onOpen: () => void;
  onToggleSub: () => void;
  busy: boolean;
}) {
  return (
    <div
      onClick={onOpen}
      className={cn(
        'group cursor-pointer rounded-2xl border p-5 transition-colors',
        channel.isRecommended
          ? 'border-reel-red/40 bg-reel-red/[0.06] hover:border-reel-red/60'
          : 'border-white/10 bg-noir-100/50 hover:border-white/20',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold text-white group-hover:text-reel-red-soft">{channel.name}</h3>
          <p className="text-xs text-white/40">
            {channel.subscribersCount} subscriber{channel.subscribersCount === 1 ? '' : 's'}
          </p>
        </div>
        {channel.isRecommended && (
          <span className="shrink-0 rounded-full bg-reel-red/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-reel-red-soft">
            Recommended
          </span>
        )}
      </div>
      {channel.description && <p className="mt-2 line-clamp-2 text-sm text-white/60">{channel.description}</p>}

      <div className="mt-4" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          onClick={onToggleSub}
          disabled={busy}
          className={cn(
            'rounded-full border px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50',
            channel.isSubscribedByMe
              ? 'border-white/15 text-white/70 hover:border-white/30 hover:text-white'
              : 'border-reel-red/60 bg-reel-red/15 text-white hover:bg-reel-red/25',
          )}
        >
          {channel.isSubscribedByMe ? 'Subscribed' : 'Subscribe'}
        </button>
      </div>
    </div>
  );
}

export default function ChannelsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');

  const channels = useQuery({
    queryKey: ['channels', search],
    queryFn: () => channelsService.list(search || undefined),
    placeholderData: (prev) => prev,
  });

  const subMut = useMutation({
    mutationFn: (c: GetChannelDto) => (c.isSubscribedByMe ? channelsService.unsubscribe(c.id) : channelsService.subscribe(c.id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['channels'] }),
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update subscription.'),
  });

  const all = channels.data ?? [];
  const recommended = all.filter((c) => c.isRecommended);
  const rest = all.filter((c) => !c.isRecommended);

  const cardProps = (c: GetChannelDto) => ({
    channel: c,
    onOpen: () => navigate(paths.channel(c.id)),
    onToggleSub: () => subMut.mutate(c),
    busy: subMut.isPending,
  });

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="pt-8">
        <p className="eyebrow mb-3">Announcements</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Channels</h1>
        <p className="mt-3 max-w-md text-white/50">Subscribe to announcement channels to get their posts in your notifications.</p>
      </motion.div>

      <form
        onSubmit={(e) => { e.preventDefault(); setSearch(term.trim()); }}
        className="mt-8 max-w-sm"
      >
        <TextField placeholder="Search channels…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search channels" />
      </form>

      {channels.isLoading ? (
        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/5" />)}
        </div>
      ) : all.length === 0 ? (
        <div className="mt-10"><EmptyState title="No channels yet" description="Approved announcement channels will appear here." /></div>
      ) : (
        <>
          {recommended.length > 0 && (
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-reel-red-soft">Recommended</h2>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recommended.map((c) => <ChannelCard key={c.id} {...cardProps(c)} />)}
              </div>
            </section>
          )}
          <section className="mt-8">
            {recommended.length > 0 && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-white/40">All channels</h2>}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((c) => <ChannelCard key={c.id} {...cardProps(c)} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
