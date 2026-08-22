import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { GetDuelDto, GetFilmDto } from '@/types/api';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';

type Side = 'left' | 'right' | 'center';

/**
 * Classic two-sided knockout bracket (Champions-League style): rounds fan out to
 * the left and right and converge toward the centre, where the Grand Final and
 * Champion sit. Read-only — voting happens in Today's Duels.
 */
export default function Bracket({
  duels,
  posterMap,
  championTitle,
}: {
  duels: GetDuelDto[];
  posterMap: Map<string, GetFilmDto>;
  championTitle?: string | null;
}) {
  const model = useMemo(() => buildBracket(duels), [duels]);

  if (!model) {
    return <p className="text-sm text-white/40">No bracket has been drawn for this tournament yet.</p>;
  }

  const { leftColumns, rightColumns, finalMatch, rounds } = model;
  // fixed height so justify-around fans the earlier rounds out and converges later ones
  const widest = Math.max(1, ...leftColumns.concat(rightColumns).map((c) => c.list.length));
  // Floor is 360 (not 300) so the centre column — Grand Final card centred on the midline with
  // the Champion card sitting fully below it — never spills past the strip on tiny (4/8-team)
  // brackets where `widest` is 1–2 and wouldn't otherwise reserve enough vertical room.
  const height = Math.max(360, widest * 112);
  // content signature — re-measure the scroll affordance when the bracket changes shape
  const contentKey = `${leftColumns.length}:${rightColumns.length}:${duels.length}`;

  return (
    <>
      {/* ─ Desktop / tablet (sm+): classic two-sided fanned bracket ──────────────
          Lives inside a very tall, horizontally-scrolling strip. That layout has
          room to breathe on wide screens, but on a phone the ~1800px-tall,
          GPU-promoted scroll layer (`-webkit-overflow-scrolling:touch`) leaves a
          frozen "ghost" of the glowing Grand Final card during vertical page
          scroll — so it is desktop-only and the mobile stack below replaces it. */}
      <div className="hidden sm:block">
        <ScrollAffordance contentKey={contentKey}>
          <div className="mx-auto flex min-w-max items-stretch justify-center gap-5" style={{ height }}>
            {/* left half: rounds ascending toward centre */}
            {leftColumns.map((col) => (
              <Column key={`L${col.round}`} col={col} side="left" posterMap={posterMap} />
            ))}

            {/* centre: grand final + champion. The match card is the vertical pivot — two
                equal flex-1 zones above/below sit it on the strip midline so it lines up with
                the two semi-final cards feeding it. `items-stretch` (not items-center) keeps the
                card at the column width, so a long film title truncates like every other card
                instead of ballooning the card out over the neighbouring semi-final columns. */}
            <div className="flex w-56 snap-center flex-col items-stretch">
              <div className="flex flex-1 flex-col items-center justify-end pb-2">
                <p className="eyebrow">Grand Final</p>
              </div>
              {finalMatch ? (
                <BracketMatch duel={finalMatch} posterMap={posterMap} side="center" large />
              ) : (
                <div className="rounded-xl border border-dashed border-white/15 bg-noir-200/40 p-4 text-center text-xs text-white/35">
                  Awaiting finalists
                </div>
              )}
              <div className="flex flex-1 flex-col items-center justify-start pt-4">
                <ChampionCard title={championTitle} />
              </div>
            </div>

            {/* right half: rounds descending away from centre (round 1 furthest out) */}
            {rightColumns.map((col) => (
              <Column key={`R${col.round}`} col={col} side="right" posterMap={posterMap} />
            ))}
          </div>
        </ScrollAffordance>
      </div>

      {/* ─ Mobile (< sm): single-column vertical stack in normal document flow ────
          Rounds run top-to-bottom, then the Grand Final, then the Champion — each
          in its own in-flow section. No fixed height and no promoted scroll layer,
          so nothing can stay pinned/ghost behind the scrolling list. */}
      <MobileBracket rounds={rounds} finalMatch={finalMatch} posterMap={posterMap} championTitle={championTitle} />
    </>
  );
}

/* ---------------------------- mobile stack ---------------------------- */

/** Human label for a round based on how many matches it holds. */
function roundLabel(matches: number) {
  if (matches === 2) return 'Semi-finals';
  if (matches === 4) return 'Quarter-finals';
  return `Round of ${matches * 2}`;
}

function MobileBracket({
  rounds,
  finalMatch,
  posterMap,
  championTitle,
}: {
  rounds: Col[];
  finalMatch?: GetDuelDto;
  posterMap: Map<string, GetFilmDto>;
  championTitle?: string | null;
}) {
  return (
    <div className="space-y-7 sm:hidden">
      {rounds.map((col) => (
        <section key={col.round}>
          <p className="eyebrow mb-2">{roundLabel(col.list.length)}</p>
          <div className="space-y-2">
            {col.list.map((d) => (
              <BracketMatch key={d.id} duel={d} posterMap={posterMap} side="center" />
            ))}
          </div>
        </section>
      ))}

      <section>
        <p className="eyebrow mb-2">Grand Final</p>
        {finalMatch ? (
          <BracketMatch duel={finalMatch} posterMap={posterMap} side="center" large />
        ) : (
          <div className="rounded-xl border border-dashed border-white/15 bg-noir-200/40 p-4 text-center text-xs text-white/35">
            Awaiting finalists
          </div>
        )}
      </section>

      <ChampionCard title={championTitle} />
    </div>
  );
}

/* --------------------------- scroll affordance --------------------------- */

/**
 * Wraps the horizontally-scrolling bracket with mobile-only affordances:
 *  - edge fade gradients (right when more is to the right, left once scrolled)
 *  - a one-time "swipe" hint that fades out after the first scroll
 *  - smooth touch scrolling + light proximity snapping
 * All overlays are `sm:hidden`, so desktop is untouched. The gradients only show
 * when the content actually overflows, so a bracket that fits shows nothing.
 */
function ScrollAffordance({ contentKey, children }: { contentKey: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setOverflowing(max > 4);
    setAtStart(el.scrollLeft <= 2);
    setAtEnd(el.scrollLeft >= max - 2);
  }, []);

  // Re-measure on mount, whenever the bracket's shape changes, and on resize/orientation.
  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    const onScroll = () => {
      measure();
      if (el.scrollLeft > 12) setHintDismissed(true);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
    };
  }, [measure, contentKey]);

  const showHint = overflowing && !atEnd && !hintDismissed;

  return (
    <div className="relative">
      <div
        ref={ref}
        className="no-scrollbar snap-x snap-proximity overflow-x-auto overflow-y-hidden overscroll-x-contain pb-4 [-webkit-overflow-scrolling:touch] sm:snap-none"
      >
        {children}
      </div>

      {/* left edge fade — appears once the user has scrolled away from the start */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-noir-0 to-transparent transition-opacity duration-300 sm:hidden',
          overflowing && !atStart ? 'opacity-100' : 'opacity-0',
        )}
      />
      {/* right edge fade — signals there's more bracket to the right */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-noir-0 to-transparent transition-opacity duration-300 sm:hidden',
          overflowing && !atEnd ? 'opacity-100' : 'opacity-0',
        )}
      />

      {/* one-time swipe hint (mobile only) */}
      <AnimatePresence>
        {showHint && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.35 }}
            className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 sm:hidden"
          >
            <span className="flex items-center gap-1.5 rounded-full border border-reel-red/40 bg-noir-0/85 px-3 py-1.5 text-[11px] font-medium text-white/85 shadow-glow-sm backdrop-blur">
              Swipe to explore the bracket
              <motion.svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-reel-red"
                animate={{ x: [0, 5, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </motion.svg>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------- model ------------------------------- */

interface Col {
  round: number;
  list: GetDuelDto[];
}
function buildBracket(duels: GetDuelDto[]) {
  if (duels.length === 0) return null;
  const byRound = new Map<number, GetDuelDto[]>();
  duels.forEach((d) => {
    const l = byRound.get(d.roundNumber) ?? [];
    l.push(d);
    byRound.set(d.roundNumber, l);
  });
  const rounds = [...byRound.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([round, list]) => ({ round, list: list.sort((a, b) => a.positionInRound - b.positionInRound) }));

  const last = rounds[rounds.length - 1];
  const hasFinal = last.list.length === 1;
  const finalMatch = hasFinal ? last.list[0] : undefined;
  const splitRounds = hasFinal ? rounds.slice(0, -1) : rounds;

  const leftColumns: Col[] = [];
  const rightColumns: Col[] = [];
  splitRounds.forEach(({ round, list }) => {
    const mid = Math.ceil(list.length / 2);
    leftColumns.push({ round, list: list.slice(0, mid) });
    rightColumns.push({ round, list: list.slice(mid) });
  });
  // right side: innermost round nearest the centre, round 1 furthest out
  rightColumns.reverse();

  // full ordered rounds (final excluded) for the mobile top-to-bottom stack
  return { leftColumns, rightColumns, finalMatch, rounds: splitRounds };
}

/* ------------------------------- pieces ------------------------------- */

function Column({ col, side, posterMap }: { col: Col; side: Side; posterMap: Map<string, GetFilmDto> }) {
  return (
    <div className="flex w-52 snap-start flex-col justify-around">
      {col.list.map((d) => (
        <BracketMatch key={d.id} duel={d} posterMap={posterMap} side={side} />
      ))}
    </div>
  );
}

function BracketMatch({
  duel,
  posterMap,
  side,
  large,
}: {
  duel: GetDuelDto;
  posterMap: Map<string, GetFilmDto>;
  side: Side;
  large?: boolean;
}) {
  const row = (filmId: string, title: string, votes: number) => {
    const isWinner = duel.winnerFilmId === filmId;
    const isLoser = !!duel.winnerFilmId && !isWinner;
    const poster = posterMap.get(filmId)?.posterUrl;
    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-lg px-2 py-1.5',
          isWinner && 'bg-reel-red/12 ring-1 ring-reel-red/40',
          isLoser && 'opacity-45',
        )}
      >
        <div className="h-8 w-6 shrink-0 overflow-hidden rounded bg-noir-300">
          {poster && <img src={posterUrl(poster, 'w342')} alt="" className="h-full w-full object-cover" />}
        </div>
        <span className={cn('flex-1 truncate text-xs', isWinner ? 'font-semibold text-white' : 'text-white/70')}>
          {title}
        </span>
        <span className="font-mono text-[11px] text-white/45">{votes}</span>
      </div>
    );
  };

  return (
    <div className="relative">
      {/* connector stub toward the centre */}
      {side !== 'center' && (
        <span
          className={cn(
            'pointer-events-none absolute top-1/2 h-px w-5 bg-gradient-to-r from-white/25 to-transparent',
            side === 'left' ? 'left-full' : 'right-full rotate-180',
          )}
        />
      )}
      <div
        className={cn(
          'space-y-1 rounded-xl border bg-noir-200/50 p-1.5',
          large ? 'border-reel-red/40 shadow-glow-sm' : 'border-white/10',
        )}
      >
        {row(duel.filmAId, duel.filmATitle, duel.filmAVotes)}
        {row(duel.filmBId, duel.filmBTitle, duel.filmBVotes)}
      </div>
    </div>
  );
}

function ChampionCard({ title }: { title?: string | null }) {
  return (
    <div className="w-full rounded-2xl border border-reel-red/50 bg-gradient-to-b from-ember-900/60 to-noir-100 p-4 text-center shadow-glow">
      <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-reel-red/20 text-reel-red">
        <svg width="18" height="18" viewBox="0 0 24 24" className="fill-current">
          <path d="M18 2H6v2H2v3a4 4 0 004 4 6 6 0 005 5.9V19H8v2h8v-2h-3v-2.1A6 6 0 0018 11a4 4 0 004-4V4h-4V2zM6 9a2 2 0 01-2-2V6h2v3zm14-2a2 2 0 01-2 2V6h2v1z" />
        </svg>
      </div>
      <p className="font-display text-sm font-extrabold text-white">{title ?? 'TBD'}</p>
      <p className="mt-0.5 text-[11px] text-white/40">{title ? 'Champion' : 'To be decided'}</p>
    </div>
  );
}
