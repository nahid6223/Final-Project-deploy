import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import TokenIcon from '@/components/ui/TokenIcon';
import { questsService, QUESTS_QUERY_KEY, QUESTS_CLAIMABLE_KEY } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import type {
  OneTimeQuestDto, RepeatableQuestDto, TieredQuestDto,
  QuestsOverviewDto, ClaimTierResultDto, ClaimOneTimeResultDto,
  ClaimableStatusDto, GetProfileDto,
} from '@/types/api';

const CheckIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/** Small amber token reward pill, matching the navbar/Store token accent. */
function Reward({ amount, dim }: { amount: number; dim?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold',
      dim ? 'border-white/10 text-white/40' : 'border-amber-400/30 bg-amber-400/10 text-amber-200')}>
      <TokenIcon className="h-3.5 w-3.5" />+{amount}
    </span>
  );
}

function CompletedBadge() {
  return (
    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-reel-red/20 text-reel-red">
      <CheckIcon className="h-3 w-3" />
    </span>
  );
}

type Tone = 'done' | 'active' | 'idle';

/** Full-width, single-row card shell shared by every task type. Stacks on mobile, goes horizontal at sm+. */
function CardShell({ tone = 'idle', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <div className={cn(
      'relative flex flex-col gap-4 rounded-2xl border p-5 transition-colors sm:flex-row sm:items-center sm:gap-6 sm:p-6',
      tone === 'done' && 'border-reel-red/25 bg-reel-red/[0.05]',
      tone === 'active' && 'border-amber-400/30 bg-amber-400/[0.04]',
      tone === 'idle' && 'border-white/10 bg-noir-100/60 hover:border-white/20',
    )}>
      {children}
    </div>
  );
}

/** Left section: icon tile + title + description (fixed width at sm+). */
function QuestHead({ icon, title, description, badge }: { icon: string; title: string; description: string; badge?: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 sm:w-72 sm:shrink-0">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/5 text-2xl leading-none ring-1 ring-white/10">
        {icon}
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h3 className="truncate font-display text-base font-bold text-white">{title}</h3>
          {badge}
        </div>
        <p className="mt-1 text-sm leading-snug text-white/45">{description}</p>
      </div>
    </div>
  );
}

/** Merge a claim's authoritative refreshed quest DTO back into the cached board, and stamp
 *  the new balance. Discriminates tiered (has `triggerType`) vs one-time (has `questId`). */
function applyClaim(
  board: QuestsOverviewDto,
  quest: TieredQuestDto | OneTimeQuestDto,
  tokens: number,
): QuestsOverviewDto {
  if ('triggerType' in quest) {
    return { ...board, tokens, tiered: board.tiered.map((t) => (t.triggerType === quest.triggerType ? quest : t)) };
  }
  return { ...board, tokens, oneTime: board.oneTime.map((o) => (o.questId === quest.questId ? quest : o)) };
}

/* Shared Claim button + "+N" reward flash used by BOTH tiered and one-time cards. */
function ClaimButton({ reward, claimFn }: { reward: number; claimFn: () => Promise<ClaimTierResultDto | ClaimOneTimeResultDto> }) {
  const qc = useQueryClient();
  const [flash, setFlash] = useState<number | null>(null);
  const claim = useMutation({
    mutationFn: claimFn,
    onSuccess: (res) => {
      setFlash(res.rewardGranted);
      window.setTimeout(() => setFlash(null), 1400);
      toast.success(`Claimed +${res.rewardGranted} tokens`);

      // Write the claim's OWN authoritative response straight into the caches instead of
      // relying on invalidate→refetch. In production the follow-up GET /me and /Quests/me
      // were coming back stale-looking (React Query's structural sharing then skipped the
      // re-render), so the navbar balance and Claim button stayed frozen until a manual
      // reload. setQueryData with a fresh object reference always notifies observers, and it
      // trusts the value the write itself just returned — no second round-trip to go stale.
      qc.setQueryData<GetProfileDto>(['me'], (old) => (old ? { ...old, tokens: res.tokens } : old)); // navbar balance
      const nextBoard = qc.setQueryData<QuestsOverviewDto>(
        QUESTS_QUERY_KEY,
        (old) => (old ? applyClaim(old, res.quest, res.tokens) : old),
      );
      // Navbar Tasks dot: re-derive locally from the updated board (no refetch to go stale).
      if (nextBoard) {
        const hasClaimable = nextBoard.oneTime.some((o) => o.isClaimable) || nextBoard.tiered.some((t) => t.isClaimable);
        qc.setQueryData<ClaimableStatusDto>(QUESTS_CLAIMABLE_KEY, { hasClaimable });
      }
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not claim reward.'),
  });
  return (
    <div className="relative">
      <AnimatePresence>
        {flash != null && (
          <motion.span
            key="flash"
            initial={{ opacity: 0, y: 4, scale: 0.9 }}
            animate={{ opacity: 1, y: -24, scale: 1 }}
            exit={{ opacity: 0, y: -36 }}
            transition={{ duration: 0.5 }}
            className="pointer-events-none absolute right-2 -top-1 inline-flex items-center gap-1 text-sm font-bold text-amber-300"
          >
            <TokenIcon className="h-4 w-4" />+{flash}
          </motion.span>
        )}
      </AnimatePresence>
      <button
        type="button"
        onClick={() => claim.mutate()}
        disabled={claim.isPending}
        className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-reel-red to-reel-red-soft px-4 py-2 text-sm font-bold text-white shadow-glow-sm transition hover:brightness-110 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <TokenIcon className="h-4 w-4" />
        {claim.isPending ? 'Claiming…' : `Claim +${reward}`}
      </button>
    </div>
  );
}

/* ------------------------------- One-Time (manual claim) ------------------------------- */
function OneTimeCard({ q }: { q: OneTimeQuestDto }) {
  return (
    <CardShell tone={q.isClaimable ? 'active' : q.completed ? 'done' : 'idle'}>
      <QuestHead icon={q.icon} title={q.title} description={q.description} badge={q.claimed && <CompletedBadge />} />
      <div className="hidden flex-1 sm:block" />
      <div className="flex items-center gap-3 sm:shrink-0">
        {q.isClaimable ? (
          <ClaimButton reward={q.tokenReward} claimFn={() => questsService.claimOneTime(q.questId)} />
        ) : (
          <>
            <Reward amount={q.tokenReward} dim={q.claimed} />
            <span className="text-xs font-semibold text-white/35">{q.claimed ? 'Claimed' : 'Incomplete'}</span>
          </>
        )}
      </div>
    </CardShell>
  );
}

/* ------------------------------- Milestones (tiered, manual claim) ------------------------------- */
/* Per-track copy for the single "next goal" line that replaces the old tier-pip row. */
const TIER_GOAL: Record<string, { verb: string; one: string; many: string }> = {
  CountriesUnlocked: { verb: 'unlock', one: 'country', many: 'countries' },
  FilmsWatched: { verb: 'watch', one: 'film', many: 'films' },
  SeriesCompleted: { verb: 'complete', one: 'series', many: 'series' },
  FollowersGained: { verb: 'reach', one: 'follower', many: 'followers' },
};
/** The single next-tier target shown per card, e.g. "Next: unlock 5 countries". */
function nextGoalLabel(q: TieredQuestDto): string {
  if (q.nextThreshold == null) return 'All tiers complete';
  const g = TIER_GOAL[q.triggerType];
  const n = q.nextThreshold;
  if (!g) return `Next: reach ${n}`;
  return `Next: ${g.verb} ${n} ${n === 1 ? g.one : g.many}`;
}

function MilestoneCard({ q }: { q: TieredQuestDto }) {
  const claimedTiers = q.tiers.filter((t) => t.claimed).length;
  const allDone = q.nextThreshold == null;
  // Progress toward the SINGLE next tier only (e.g. 3/5), never toward the final max.
  const pct = allDone ? 1 : Math.min(1, q.currentValue / (q.nextThreshold || 1));

  return (
    <CardShell tone={q.isClaimable ? 'active' : allDone ? 'done' : 'idle'}>
      <QuestHead icon={q.icon} title={q.title} description={q.description} />

      {/* Middle: single next-goal target + progress toward THAT tier only (pips removed) */}
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex items-center justify-between gap-3 text-xs">
          <span className="truncate font-medium text-white/60">{nextGoalLabel(q)}</span>
          {!allDone && <span className="shrink-0 tabular-nums text-white/35">{q.currentValue} / {q.nextThreshold}</span>}
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-reel-red to-reel-red-soft transition-all duration-500" style={{ width: `${pct * 100}%` }} />
        </div>
      </div>

      {/* Right: summary + claim */}
      <div className="flex items-center justify-between gap-4 sm:w-52 sm:shrink-0 sm:flex-col sm:items-end sm:justify-center sm:text-right">
        <div className="text-xs text-white/40">
          <span className="text-white/60">{claimedTiers}/{q.tiers.length}</span> claimed
        </div>
        {q.isClaimable ? (
          <ClaimButton reward={q.nextClaimReward} claimFn={() => questsService.claimTier(q.triggerType)} />
        ) : (
          <span className="text-xs font-semibold text-white/30">{allDone ? 'Complete' : 'Keep going'}</span>
        )}
      </div>
    </CardShell>
  );
}

/* ------------------------------- Weekly (repeatable) ------------------------------- */
function WeeklyCard({ q }: { q: RepeatableQuestDto }) {
  const state = q.completedThisCycle ? 'done' : q.available ? 'open' : 'waiting';
  return (
    <CardShell tone={q.completedThisCycle ? 'done' : q.available ? 'active' : 'idle'}>
      <QuestHead
        icon={q.icon}
        title={q.title}
        description={q.description}
        badge={<span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/45">Weekly</span>}
      />
      <div className="hidden flex-1 sm:block" />
      <div className="flex items-center gap-3 sm:shrink-0">
        <Reward amount={q.tokenReward} dim={q.completedThisCycle} />
        <span className="text-xs font-medium text-white/40">
          {state === 'done' ? 'Completed this week' : state === 'open' ? 'Available now' : 'Waiting for this week’s winner'}
        </span>
      </div>
    </CardShell>
  );
}

/* ------------------------------- Layout ------------------------------- */
function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline gap-3">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h2>
        {subtitle && <span className="text-sm text-white/40">{subtitle}</span>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

/** The Tasks (Quests) page — earn Tokens by completing achievements. Dedicated page only. */
export default function TasksPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: QUESTS_QUERY_KEY, queryFn: questsService.me });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-6 pb-16">
        <div className="pt-8"><Skeleton className="h-12 w-48" /></div>
        <div className="mt-10 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-6 pt-10 pb-16">
        <EmptyState title="Couldn't load your tasks" description="Please try again in a moment." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="pt-8"
      >
        <p className="eyebrow mb-3">Earn tokens</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Tasks</h1>
        <p className="mt-3 max-w-md text-white/50">Complete achievements to earn tokens — then spend them in the Store.</p>
      </motion.div>

      {data.oneTime.length > 0 && (
        <Section title="One-Time" subtitle="Complete once">
          {data.oneTime.map((q) => <OneTimeCard key={q.questId} q={q} />)}
        </Section>
      )}
      {data.tiered.length > 0 && (
        <Section title="Milestones" subtitle="Claim a reward for each tier you reach">
          {data.tiered.map((q) => <MilestoneCard key={q.triggerType} q={q} />)}
        </Section>
      )}
      {data.repeatable.length > 0 && (
        <Section title="Weekly" subtitle="Resets each week">
          {data.repeatable.map((q) => <WeeklyCard key={q.questId} q={q} />)}
        </Section>
      )}
    </div>
  );
}
