/**
 * Persists which duels the current browser has voted on, so the voted/locked UI
 * survives a page refresh (the backend rejects a second vote, but doesn't tell
 * the client which duels were already voted — so we remember locally).
 */
const KEY = 'reel.votedDuels';

export function loadVotedDuels(): Set<string> {
  try {
    const raw = localStorage.getItem(KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function saveVotedDuels(set: Set<string>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...set]));
  } catch {
    /* storage unavailable — in-memory state still holds for the session */
  }
}

// NOTE: the Movie-of-the-Week voted state is intentionally NOT persisted here.
// It is read fresh from the backend (GET /WeeklyMovieVotes/mine/current) on every
// mount — see useMyWeeklyVote — because the DB row is the only value that stays
// correct across server restarts and cleared local storage.
