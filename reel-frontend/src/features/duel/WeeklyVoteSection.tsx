import { useState } from 'react';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { toast } from '@/store/uiStore';
import { posterUrl } from '@/utils/tmdb';
import { extractApiError } from '@/api/axiosConfig';
import type { GetFilmDto } from '@/types/api';
import { useWeeklyCandidates, useCurrentWeekly, useWeeklyResults, useVoteWeekly, useMyWeeklyVote } from './hooks';

/** Movie of the Week: current winner, candidates to vote on, and past winners. */
export default function WeeklyVoteSection({ posterMap }: { posterMap: Map<string, GetFilmDto> }) {
  const candidates = useWeeklyCandidates();
  const current = useCurrentWeekly();
  const results = useWeeklyResults();
  const vote = useVoteWeekly();
  // Voted state comes ONLY from the backend (refetched on every mount), so it stays
  // correct across server restarts, refreshes, and cleared caches. `optimisticFilmId`
  // gives instant feedback for the current click until the query confirms the truth.
  const myVote = useMyWeeklyVote();
  const [optimisticFilmId, setOptimisticFilmId] = useState<string | null>(null);
  const votedFilmId = myVote.data?.filmId ?? optimisticFilmId;

  const castVote = (filmId: string) => {
    setOptimisticFilmId(filmId); // optimistic — the query is still the source of truth
    vote.mutate(
      { filmId },
      {
        onSuccess: () => toast.success('Your vote for the week is in!'),
        onError: (e) => {
          const status = extractApiError(e).status;
          // 400/409 => already voted this week (e.g. voted before a restart): keep it
          // locked and pull the real vote from the backend. transient => allow retry.
          if (status === 400 || status === 409) {
            toast.info('You’ve already voted this week.');
            myVote.refetch();
          } else {
            setOptimisticFilmId(null);
            toast.error('Could not record your vote. Please try again.');
          }
        },
      },
    );
  };

  const winnerPoster = current.data ? posterMap.get(current.data.winnerFilmId)?.posterUrl : undefined;

  return (
    <section>
      <p className="eyebrow mb-2">Gamification</p>
      <h2 className="mb-6 font-display text-2xl font-extrabold tracking-tightest text-white sm:text-3xl">
        Movie of the Week
      </h2>

      {/* current winner */}
      {current.data && (
        <motion.div
          initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
          className="mb-8 flex items-center gap-5 rounded-2xl border border-reel-red/40 bg-gradient-to-r from-ember-900/50 to-noir-100 p-5 shadow-glow-sm"
        >
          <div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-noir-300">
            {winnerPoster && <img src={posterUrl(winnerPoster)} alt="" className="h-full w-full object-cover" />}
          </div>
          <div>
            <p className="eyebrow mb-1">This week’s winner</p>
            <p className="font-display text-2xl font-extrabold text-white">{current.data.winnerFilmTitle}</p>
            <p className="mt-1 text-sm text-white/50">{current.data.totalVotes} votes</p>
          </div>
        </motion.div>
      )}

      {/* candidates */}
      <h3 className="mb-3 text-sm font-semibold text-white/70">Vote for next week</h3>
      {candidates.isLoading ? (
        <div className="flex gap-4 overflow-hidden">{Array.from({ length: 6 }).map((_, i) => <PosterSkeleton key={i} />)}</div>
      ) : (candidates.data?.length ?? 0) === 0 ? (
        <EmptyState title="No candidates yet" description="Watch more films to unlock weekly vote candidates." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {candidates.data!.map((c) => {
            const chosen = votedFilmId === c.filmId;
            // disable until the backend has told us the true voted state, so a stale
            // "Vote" button can't flash as clickable before the query resolves
            const disabled = !!votedFilmId || vote.isPending || myVote.isLoading;
            return (
              <div key={c.filmId} className="flex flex-col">
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-noir-200">
                  <div className="aspect-[2/3] w-full">
                    {c.posterUrl ? (
                      <img src={posterUrl(c.posterUrl)} alt={c.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-white/25">No art</div>
                    )}
                  </div>
                  {typeof c.imdbRating === 'number' && (
                    <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white backdrop-blur">
                      <span className="text-reel-red">★</span> {c.imdbRating.toFixed(1)}
                    </span>
                  )}
                </div>
                <p className="mt-2 truncate text-sm font-medium text-white/90">{c.title}</p>
                <ShinyButton
                  size="sm"
                  variant={chosen ? 'solid' : 'outline'}
                  className="mt-2"
                  fullWidth
                  disabled={disabled}
                  onClick={() => castVote(c.filmId)}
                >
                  {chosen ? 'Voted ✓' : 'Vote'}
                </ShinyButton>
              </div>
            );
          })}
        </div>
      )}

      {/* past winners */}
      {(results.data?.length ?? 0) > 0 && (
        <div className="mt-10">
          <h3 className="mb-3 text-sm font-semibold text-white/70">Past winners</h3>
          <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-noir-100/50">
            {results.data!.map((r) => (
              <div key={r.id} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-white/40">
                    {new Date(r.weekStartDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </span>
                  <span className="text-sm font-medium text-white">{r.winnerFilmTitle}</span>
                </div>
                <span className="text-xs text-white/45">{r.totalVotes} votes</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
