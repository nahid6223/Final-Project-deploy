import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import { posterUrl } from '@/utils/tmdb';
import { initChoose, pickWinner, type ChooseItem, type ChooseState } from './helpMeChoose';

interface Props {
  open: boolean;
  /** The combined Watchlist pool (films + series). */
  items: ChooseItem[];
  onClose: () => void;
  /** Open the given item's detail (the page closes this overlay first). */
  onOpenItem: (item: ChooseItem) => void;
}

/**
 * "Help me choose" — an instant, private, sequential elimination over the user's
 * own Watchlist (king-of-the-hill; see {@link helpMeChoose}). No backend, no
 * pacing: every click immediately advances to the next matchup until one winner
 * remains. Red Noir styling, echoing the Duel matchup card's visual language.
 */
export default function HelpMeChooseModal({ open, items, onClose, onOpenItem }: Props) {
  const [state, setState] = useState<ChooseState | null>(null);

  const start = useCallback(() => setState(initChoose(items)), [items]);

  // (Re)start a fresh run each time the overlay opens; clear on close.
  useEffect(() => {
    if (open) setState(initChoose(items));
    else setState(null);
    // Intentionally keyed on `open` only — reshuffling mid-run on a Watchlist
    // refetch would be jarring; a run is a self-contained session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Escape closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const pick = (winnerKey: string) => setState((s) => (s ? pickWinner(s, winnerKey) : s));

  return (
    <AnimatePresence>
      {open && state && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        >
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            role="dialog"
            aria-modal="true"
            aria-label="Help me choose"
            className="glass relative z-10 flex max-h-[calc(100vh-2rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl p-5 shadow-2xl sm:p-7"
          >
            {/* header */}
            <div className="mb-5 flex shrink-0 items-start justify-between gap-4">
              <div>
                <p className="eyebrow mb-1.5">Help me choose</p>
                <h2 className="font-display text-2xl font-extrabold tracking-tightest text-white sm:text-3xl">
                  {state.phase === 'result' ? (state.total === 1 ? 'Your only pick' : 'Watch this') : 'Which one?'}
                </h2>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
                  <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                </svg>
              </button>
            </div>

            {/* progress (only while comparing) */}
            {state.phase === 'compare' && (
              <div className="mb-5 shrink-0">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-white/45">
                  <span>
                    Round {state.picksMade + 1} of {state.totalRounds}
                  </span>
                  <span className="text-white/40">{state.total - state.picksMade} still in</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-reel-red shadow-glow-sm"
                    initial={false}
                    animate={{ width: `${(state.picksMade / Math.max(1, state.totalRounds)) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 200, damping: 30 }}
                  />
                </div>
              </div>
            )}

            <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
              {state.phase === 'compare' && state.champion && state.challenger ? (
                <CompareView champion={state.champion} challenger={state.challenger} onPick={pick} />
              ) : state.champion ? (
                <ResultView
                  winner={state.champion}
                  single={state.total === 1}
                  onOpen={() => onOpenItem(state.champion!)}
                  onAgain={start}
                  onClose={onClose}
                />
              ) : null}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* --------------------------------- compare -------------------------------- */

function CompareView({
  champion,
  challenger,
  onPick,
}: {
  champion: ChooseItem;
  challenger: ChooseItem;
  onPick: (key: string) => void;
}) {
  return (
    // Keyed on the pair so each new matchup fades/slides in.
    <AnimatePresence mode="wait">
      <motion.div
        key={`${champion.key}|${challenger.key}`}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2 }}
        className="flex items-stretch gap-3 sm:gap-5"
      >
        <ChoiceCard item={champion} onPick={onPick} />
        <div className="flex flex-col items-center justify-center px-0.5">
          <span className="font-display text-xl font-extrabold text-white/25 sm:text-2xl">VS</span>
        </div>
        <ChoiceCard item={challenger} onPick={onPick} />
      </motion.div>
    </AnimatePresence>
  );
}

function ChoiceCard({ item, onPick }: { item: ChooseItem; onPick: (key: string) => void }) {
  const poster = posterUrl(item.posterUrl);
  return (
    <motion.button
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 300, damping: 22 }}
      onClick={() => onPick(item.key)}
      className="group/side relative flex min-w-0 flex-1 flex-col items-center gap-3 rounded-2xl border border-white/10 bg-noir-200/50 p-3 text-left transition-colors hover:border-reel-red/50 hover:bg-reel-red/5 sm:p-4"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl border border-white/10 bg-noir-300">
        {poster ? (
          <img
            src={poster}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover/side:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 p-3">
            <span className="font-display text-4xl font-extrabold text-white/10">REEL</span>
            <span className="mt-2 line-clamp-2 text-center text-[11px] text-white/40">{item.title}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-white/70 backdrop-blur">
          {item.kind}
        </span>
        {typeof item.rating === 'number' && (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur">
            <span className="text-reel-red">★</span>
            {item.rating.toFixed(1)}
          </div>
        )}
      </div>

      <p className="w-full truncate text-center text-sm font-semibold text-white" title={item.title}>
        {item.title}
      </p>

      <span className="rounded-full bg-white/5 px-5 py-1.5 text-xs font-medium text-white/80 ring-1 ring-white/10 transition-colors group-hover/side:bg-reel-red group-hover/side:text-white group-hover/side:ring-reel-red">
        Pick this
      </span>
    </motion.button>
  );
}

/* --------------------------------- result --------------------------------- */

function ResultView({
  winner,
  single,
  onOpen,
  onAgain,
  onClose,
}: {
  winner: ChooseItem;
  single: boolean;
  onOpen: () => void;
  onAgain: () => void;
  onClose: () => void;
}) {
  const poster = posterUrl(winner.posterUrl);
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="flex flex-col items-center gap-5 pb-4 pt-8 text-center"
    >
      <div className="relative">
        {/* soft red halo behind the winning poster */}
        <div className="pointer-events-none absolute -inset-4 rounded-3xl bg-reel-red/20 blur-2xl" />
        <div className="relative aspect-[2/3] w-40 overflow-hidden rounded-2xl border border-reel-red/50 bg-noir-300 shadow-glow sm:w-48">
          {poster ? (
            <img src={poster} alt={winner.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-ember-900 to-noir-0 p-3">
              <span className="font-display text-4xl font-extrabold text-white/10">REEL</span>
              <span className="mt-2 line-clamp-2 text-center text-[11px] text-white/40">{winner.title}</span>
            </div>
          )}
          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-reel-red px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white shadow-glow">
            {single ? 'Your pick' : 'Winner'}
          </span>
        </div>
      </div>

      <div>
        <p className="text-sm text-white/50">{single ? 'The only thing on your Watchlist:' : 'Tonight, watch:'}</p>
        <h3 className="mt-1 font-display text-2xl font-extrabold tracking-tightest text-white sm:text-3xl">
          {winner.title}
        </h3>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <ShinyButton variant="solid" onClick={onOpen}>
          View details
        </ShinyButton>
        {!single && (
          <ShinyButton variant="ghost" onClick={onAgain}>
            Choose again
          </ShinyButton>
        )}
        <ShinyButton variant="outline" onClick={onClose}>
          Done
        </ShinyButton>
      </div>
    </motion.div>
  );
}
