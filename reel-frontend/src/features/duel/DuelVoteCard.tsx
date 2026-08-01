import { motion } from 'framer-motion';
import type { GetDuelDto, GetFilmDto, Guid } from '@/types/api';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';

interface Props {
  duel: GetDuelDto;
  posterMap: Map<string, GetFilmDto>;
  onVote: (duelId: Guid, filmId: Guid) => void;
  voted?: boolean;
  pending?: boolean;
}

/** A film-vs-film matchup with a shared vote-share bar and per-side voting. */
export default function DuelVoteCard({ duel, posterMap, onVote, voted, pending }: Props) {
  const total = duel.filmAVotes + duel.filmBVotes;
  const pctA = total ? Math.round((duel.filmAVotes / total) * 100) : 50;
  const pctB = 100 - pctA;
  const ended = !!duel.winnerFilmId;
  const canVote = !ended && !voted && !pending;

  const side = (which: 'A' | 'B') => {
    const filmId = which === 'A' ? duel.filmAId : duel.filmBId;
    const title = which === 'A' ? duel.filmATitle : duel.filmBTitle;
    const votes = which === 'A' ? duel.filmAVotes : duel.filmBVotes;
    const pct = which === 'A' ? pctA : pctB;
    const isWinner = duel.winnerFilmId === filmId;
    const poster = posterMap.get(filmId)?.posterUrl;

    return (
      <button
        disabled={!canVote}
        onClick={() => canVote && onVote(duel.id, filmId)}
        className={cn(
          'group/side relative flex min-w-0 flex-1 flex-col items-center gap-3 rounded-xl border p-4 transition-all',
          isWinner ? 'border-reel-red/60 bg-reel-red/10 shadow-glow-sm' : 'border-white/10 bg-noir-200/50',
          canVote && 'hover:border-reel-red/50 hover:bg-reel-red/5 cursor-pointer',
          !canVote && 'cursor-default',
        )}
      >
        {isWinner && (
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-reel-red px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-glow">
            Winner
          </span>
        )}
        <div className="h-28 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-noir-300">
          {poster ? (
            <img src={posterUrl(poster)} alt={title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-white/25">No art</div>
          )}
        </div>
        <p className="w-full truncate text-center text-sm font-semibold text-white" title={title}>{title}</p>
        <div className="text-center">
          <p className={cn('font-display text-2xl font-extrabold', isWinner ? 'text-reel-red-soft' : 'text-white')}>{pct}%</p>
          <p className="text-[11px] text-white/40">{votes} votes</p>
        </div>
        {canVote && (
          <span className="rounded-full bg-white/5 px-4 py-1.5 text-xs font-medium text-white/80 transition-colors group-hover/side:bg-reel-red group-hover/side:text-white">
            Vote
          </span>
        )}
      </button>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
      className="rounded-2xl border border-white/10 bg-noir-100/60 p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-widest text-white/40">
          Round {duel.roundNumber} · Match {duel.positionInRound}
        </span>
        <span className={cn('text-[11px] font-medium', ended ? 'text-white/40' : 'text-reel-red-soft')}>
          {ended ? 'Final' : voted ? 'Voted ✓' : 'Live'}
        </span>
      </div>

      <div className="flex items-stretch gap-3">
        {side('A')}
        <div className="flex flex-col items-center justify-center px-1">
          <span className="font-display text-lg font-extrabold text-white/30">VS</span>
        </div>
        {side('B')}
      </div>

      {/* shared vote-share bar */}
      <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-reel-red transition-[width] duration-500" style={{ width: `${pctA}%` }} />
        <div className="h-full bg-reel-red-deep/70 transition-[width] duration-500" style={{ width: `${pctB}%` }} />
      </div>
    </motion.div>
  );
}
