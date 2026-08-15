import { useState } from 'react';
import { motion } from 'framer-motion';
import DuelVoteCard from './DuelVoteCard';
import Bracket from './Bracket';
import ChampionBanner from './ChampionBanner';
import WeeklyVoteSection from './WeeklyVoteSection';
import { useActiveTournament, useTournamentDuels, useActiveDuels, useFilmPosterMap, useVoteDuel, useMyDuelVotes } from './hooks';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import type { Guid } from '@/types/api';

export default function DuelPage() {
  const active = useActiveTournament();
  const posterMap = useFilmPosterMap();
  const voteDuel = useVoteDuel();

  // the single currently-live tournament (or null); no past-tournament browsing
  const tournament = active.data ?? undefined;
  const tournamentId = tournament?.id;

  // Server-backed, userId-scoped voted set (DB is the source of truth). A small
  // local overlay gives an instant lock on click before the refetch lands.
  const serverVoted = useMyDuelVotes(tournamentId);
  const [optimisticVoted, setOptimisticVoted] = useState<Set<string>>(new Set());
  const hasVoted = (duelId: string) => serverVoted.has(duelId) || optimisticVoted.has(duelId);

  const activeDuels = useActiveDuels(tournamentId);
  const allDuels = useTournamentDuels(tournamentId);

  const handleVote = (duelId: Guid, filmId: Guid) => {
    setOptimisticVoted((prev) => new Set(prev).add(duelId)); // optimistic lock
    voteDuel.mutate(
      { duelId, votedFilmId: filmId },
      {
        // success → the ['duels'] invalidation refetches the DB voted-set, which
        // then carries the lock; the optimistic overlay just covers the gap.
        onSuccess: () => toast.success('Vote counted!'),
        onError: (e) => {
          const status = extractApiError(e).status;
          // 400/409 => already voted (keep it locked). transient/network/5xx => allow retry.
          if (status !== 400 && status !== 409) {
            setOptimisticVoted((prev) => {
              const n = new Set(prev);
              n.delete(duelId);
              return n;
            });
            toast.error('Could not record your vote. Please try again.');
          } else {
            toast.info('You’ve already voted in this duel.');
          }
        },
      },
    );
  };

  const liveDuels = (activeDuels.data ?? []).filter((d) => !d.winnerFilmId);
  const noTournament = !active.isLoading && !tournament;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-10">
      {/* header */}
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-10">
        <p className="eyebrow mb-2">Tournaments</p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl md:text-6xl">Duels</h1>
          {tournament && (
            <span className="inline-flex items-center gap-2 rounded-full border border-reel-red/50 bg-reel-red/10 px-3 py-1 text-sm font-medium text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-reel-red shadow-glow-sm" />
              {tournament.name}
            </span>
          )}
        </div>
        <p className="mt-3 max-w-xl text-white/50">
          Vote in daily film-vs-film matchups and watch the bracket fight its way to a Grand Final.
        </p>
      </motion.header>

      {/* Reigning champion — the most recently completed tournament's winning film.
          Hides itself until at least one tournament has finished. */}
      <ChampionBanner variant="banner" />

      {noTournament ? (
        <div className="mb-14 rounded-2xl border border-white/10 bg-noir-100/50 px-6 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-reel-red/25 bg-reel-red/10 text-reel-red">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 5l5-2-2 5-9 9-3 1 1-3 9-9z" />
            </svg>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-white">No active tournament</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-white/50">
            There’s no live tournament running right now. Check back soon — and vote for the Movie of the Week below.
          </p>
        </div>
      ) : (
        <>
          {/* today's duels */}
          <section className="mb-14">
            <h2 className="mb-4 font-display text-2xl font-extrabold tracking-tightest text-white sm:text-3xl">Today’s Duels</h2>
            {activeDuels.isLoading ? (
              <p className="text-sm text-white/40">Loading duels…</p>
            ) : liveDuels.length === 0 ? (
              <p className="rounded-2xl border border-white/10 bg-noir-100/50 px-5 py-8 text-center text-sm text-white/45">
                No live duels right now — check the bracket below for results.
              </p>
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {liveDuels.map((d) => (
                  <DuelVoteCard
                    key={d.id}
                    duel={d}
                    posterMap={posterMap}
                    onVote={handleVote}
                    voted={hasVoted(d.id)}
                    pending={voteDuel.isPending}
                  />
                ))}
              </div>
            )}
          </section>

          {/* bracket */}
          <section className="mb-14">
            <h2 className="mb-6 font-display text-2xl font-extrabold tracking-tightest text-white sm:text-3xl">Bracket</h2>
            {allDuels.isLoading ? (
              <p className="text-sm text-white/40">Loading bracket…</p>
            ) : (
              <Bracket duels={allDuels.data ?? []} posterMap={posterMap} championTitle={tournament?.winnerFilmTitle} />
            )}
          </section>
        </>
      )}

      {/* movie of the week (always shown) */}
      <WeeklyVoteSection posterMap={posterMap} />
    </div>
  );
}
