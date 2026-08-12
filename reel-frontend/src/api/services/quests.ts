import type { QueryClient } from '@tanstack/react-query';
import api from '../axiosConfig';
import type { QuestsOverviewDto, ClaimTierResultDto, ClaimOneTimeResultDto, ClaimableStatusDto, Guid } from '@/types/api';

/** The Tasks/quest-board query key. Both this and the navbar 'claimable' query live under ['quests']. */
export const QUESTS_QUERY_KEY = ['quests', 'me'] as const;
/** The lightweight navbar "has anything to claim?" query key. */
export const QUESTS_CLAIMABLE_KEY = ['quests', 'claimable'] as const;

/**
 * Invalidate everything quest-related — the Tasks board AND the navbar claimable dot — so both refresh
 * WITHOUT a manual reload. Uses the ['quests'] prefix, so one call covers both queries. Call from the
 * `onSuccess` of any action that can advance or claim one of the caller's own quests (watch, review,
 * add to watchlist/list, create group, complete profile, or a claim). Needed because the global query
 * `staleTime` is 60s, so simply navigating back can otherwise serve stale data.
 */
export function invalidateQuests(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: ['quests'] });
}

export const questsService = {
  /** The signed-in user's quest board (one-time / tiered / weekly). */
  me: () => api.get<QuestsOverviewDto>('/Quests/me').then((r) => r.data),

  /** Claim the next (lowest) reached-but-unclaimed tier of a tiered milestone track. */
  claimTier: (triggerType: string) =>
    api.post<ClaimTierResultDto>(`/Quests/tiered/${encodeURIComponent(triggerType)}/claim`).then((r) => r.data),

  /** Claim a completed-but-unclaimed one-time quest by its quest id. */
  claimOneTime: (questId: Guid) =>
    api.post<ClaimOneTimeResultDto>(`/Quests/onetime/${questId}/claim`).then((r) => r.data),

  /** Whether the user has at least one claimable reward — powers the navbar Tasks dot. */
  claimable: () => api.get<ClaimableStatusDto>('/Quests/claimable').then((r) => r.data),
};
