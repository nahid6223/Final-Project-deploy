import type { Guid } from '@/types/api';

/**
 * "Help me choose" — a private, instant, client-side elimination over the user's
 * own Watchlist. Completely separate from the global Tournament/Duel system: no
 * backend, no persistence, no other users, no daily pacing.
 *
 * Format: king-of-the-hill (a gauntlet). The Watchlist is shuffled once into a
 * fixed order; the first two items face off, and the winner then faces the next
 * not-yet-shown item, repeating until the order is exhausted. This introduces
 * every item exactly once (`order` is a permutation of the input) and works for
 * any count — even or odd — in exactly `n - 1` comparisons. A single item needs
 * no comparison and is returned as the winner directly.
 */

/** A Watchlist entry (film or series) normalised into one comparable shape. */
export interface ChooseItem {
  /** Stable unique key across the mixed film/series pool, e.g. `film:<guid>`. */
  key: string;
  kind: 'film' | 'series';
  id: Guid;
  title: string;
  posterUrl?: string | null;
  rating?: number | null;
}

export type ChoosePhase =
  | 'empty' // no items (guarded away by the caller; here for totality)
  | 'compare' // a matchup is on screen awaiting a pick
  | 'result'; // a single winner remains

export interface ChooseState {
  /** The fixed shuffled order — a permutation of the input items. */
  order: ChooseItem[];
  /** Current reigning winner (the "king"), or the sole/final pick. */
  champion: ChooseItem | null;
  /** The item currently challenging the champion, or null at the result. */
  challenger: ChooseItem | null;
  /** Index in `order` of the next challenger to introduce. */
  nextPos: number;
  /** Comparisons completed so far. */
  picksMade: number;
  /** Total items in the run. */
  total: number;
  /** Comparisons needed to finish (`total - 1`, or 0 for a single item). */
  totalRounds: number;
  phase: ChoosePhase;
}

/** In-place Fisher–Yates shuffle on a copy. `rng` is injectable for tests. */
export function shuffle<T>(input: readonly T[], rng: () => number = Math.random): T[] {
  const a = input.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Begin a run over the given items (shuffles once). */
export function initChoose(items: readonly ChooseItem[], rng: () => number = Math.random): ChooseState {
  const total = items.length;

  if (total === 0) {
    return { order: [], champion: null, challenger: null, nextPos: 0, picksMade: 0, total: 0, totalRounds: 0, phase: 'empty' };
  }

  const order = shuffle(items, rng);

  if (total === 1) {
    // Only one thing to watch — no comparison needed; it's the pick.
    return { order, champion: order[0], challenger: null, nextPos: 1, picksMade: 0, total: 1, totalRounds: 0, phase: 'result' };
  }

  return {
    order,
    champion: order[0],
    challenger: order[1],
    nextPos: 2,
    picksMade: 0,
    total,
    totalRounds: total - 1,
    phase: 'compare',
  };
}

/**
 * Advance the run by choosing the winner of the current matchup (by key). The
 * winner reigns on; the next unshown item challenges it, or — if the order is
 * exhausted — the run ends with the winner as the recommendation. A no-op if not
 * currently comparing or if `winnerKey` isn't one of the two on screen.
 */
export function pickWinner(state: ChooseState, winnerKey: string): ChooseState {
  if (state.phase !== 'compare' || !state.champion || !state.challenger) return state;

  const winner =
    winnerKey === state.champion.key ? state.champion : winnerKey === state.challenger.key ? state.challenger : null;
  if (!winner) return state;

  const picksMade = state.picksMade + 1;

  // More challengers waiting → the winner faces the next unshown item.
  if (state.nextPos < state.order.length) {
    return {
      ...state,
      champion: winner,
      challenger: state.order[state.nextPos],
      nextPos: state.nextPos + 1,
      picksMade,
      phase: 'compare',
    };
  }

  // Order exhausted → this winner is the final recommendation.
  return { ...state, champion: winner, challenger: null, picksMade, phase: 'result' };
}
