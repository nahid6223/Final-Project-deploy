import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import TokenIcon from '@/components/ui/TokenIcon';
import { questsService } from '@/api/services';
import { cn } from '@/utils/cn';
import type { OneTimeQuestDto, RepeatableQuestDto, TieredQuestDto } from '@/types/api';

const CheckIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 6L9 17l-5-5" />
  </svg>
);

/** Small amber token reward pill, matching the navbar/Store token accent. */
function Reward({ amount, dim }: { amount: number; dim?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold',
      dim ? 'border-white/10 text-white/40' : 'border-amber-400/30 bg-amber-400/10 text-amber-200')}>
      <TokenIcon className="h-3.5 w-3.5" />+{amount}
    </span>
  );
}

function QuestCard({ children, done }: { children: React.ReactNode; done?: boolean }) {
  return (
    <div className={cn(
      'relative rounded-2xl border p-4 transition-colors',
      done ? 'border-reel-red/30 bg-reel-red/[0.06]' : 'border-white/10 bg-noir-100/60 hover:border-white/20',
    )}>
      {children}
    </div>
  );
}

function OneTimeCard({ q }: { q: OneTimeQuestDto }) {
  return (
    <QuestCard done={q.completed}>
      <div className="flex items-start gap-3">
        <div className="text-2xl leading-none">{q.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display font-bold text-white">{q.title}</h3>
            {q.completed && (
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-reel-red/20 text-reel-red">
                <CheckIcon className="h-3 w-3" />
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-white/50">{q.description}</p>
          <div className="mt-2"><Reward amount={q.tokenReward} dim={q.completed} /></div>
        </div>
      </div>
    </QuestCard>
  );
}

function TieredCard({ q }: { q: TieredQuestDto }) {
  const completedTiers = q.tiers.filter((t) => t.completed).length;
  const allDone = q.nextThreshold == null;
  // progress toward the next uncompleted threshold (0..1)
  const pct = allDone ? 1 : Math.min(1, q.currentValue / (q.nextThreshold || 1));

  return (
    <QuestCard done={allDone}>
      <div className="flex items-start gap-3">
        <div className="text-2xl leading-none">{q.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate font-display font-bold text-white">{q.title}</h3>
            <span className="shrink-0 text-xs font-medium text-white/45">
              {allDone ? 'All tiers complete' : `${q.currentValue} / ${q.nextThreshold}`}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-white/50">{q.description}</p>

          {/* progress bar */}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-reel-red to-reel-red-soft transition-all" style={{ width: `${pct * 100}%` }} />
          </div>

          {/* tier chips */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {q.tiers.map((t) => (
              <span
                key={t.threshold}
                title={`${t.threshold} · +${t.tokenReward} tokens`}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                  t.completed
                    ? 'border-reel-red/40 bg-reel-red/15 text-white'
                    : 'border-white/10 text-white/45',
                )}
              >
                {t.completed && <CheckIcon className="h-2.5 w-2.5" />}
                {t.threshold}
              </span>
            ))}
          </div>
          <div className="mt-2 text-xs text-white/40">{completedTiers}/{q.tiers.length} tiers · up to <span className="text-amber-200/80">+{Math.max(...q.tiers.map((t) => t.tokenReward))}</span> per tier</div>
        </div>
      </div>
    </QuestCard>
  );
}

function RepeatableCard({ q }: { q: RepeatableQuestDto }) {
  const state = q.completedThisCycle ? 'done' : q.available ? 'open' : 'waiting';
  return (
    <QuestCard done={q.completedThisCycle}>
      <div className="flex items-start gap-3">
        <div className="text-2xl leading-none">{q.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display font-bold text-white">{q.title}</h3>
            <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/45">Weekly</span>
          </div>
          <p className="mt-0.5 text-sm text-white/50">{q.description}</p>
          <div className="mt-2 flex items-center gap-2">
            <Reward amount={q.tokenReward} dim={q.completedThisCycle} />
            <span className="text-xs text-white/40">
              {state === 'done' ? 'Completed this week' : state === 'open' ? 'Available now' : 'Waiting for this week’s winner'}
            </span>
          </div>
        </div>
      </div>
    </QuestCard>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <div className="mb-4 flex items-baseline gap-3">
        <h2 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h2>
        {subtitle && <span className="text-sm text-white/40">{subtitle}</span>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

/** The Tasks (Quests) page — earn Tokens by completing achievements. Dedicated page only. */
export default function TasksPage() {
  const { data, isLoading, isError } = useQuery({ queryKey: ['quests', 'me'], queryFn: questsService.me });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 pb-16">
        <div className="pt-8"><Skeleton className="h-12 w-48" /></div>
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-6xl px-6 pt-10 pb-16">
        <EmptyState title="Couldn't load your tasks" description="Please try again in a moment." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="flex flex-col gap-5 pt-8 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <p className="eyebrow mb-3">Earn tokens</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">Tasks</h1>
          <p className="mt-3 max-w-md text-white/50">Complete achievements to earn tokens — then spend them in the Store.</p>
        </div>
        <div className="inline-flex items-center gap-3 self-start rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-400/15 to-amber-400/[0.03] px-5 py-3 shadow-glow-sm sm:self-auto">
          <TokenIcon className="h-8 w-8 text-amber-300" />
          <div className="leading-tight">
            <div className="text-xs uppercase tracking-wide text-amber-200/70">Your balance</div>
            <div className="font-display text-2xl font-extrabold text-white">{data.tokens.toLocaleString()}<span className="ml-1 text-sm font-semibold text-white/50">tokens</span></div>
          </div>
        </div>
      </motion.div>

      {data.oneTime.length > 0 && (
        <Section title="One-Time" subtitle="Complete once">
          {data.oneTime.map((q) => <OneTimeCard key={q.questId} q={q} />)}
        </Section>
      )}
      {data.tiered.length > 0 && (
        <Section title="Milestones" subtitle="Level up each tier">
          {data.tiered.map((q) => <TieredCard key={q.triggerType} q={q} />)}
        </Section>
      )}
      {data.repeatable.length > 0 && (
        <Section title="Weekly" subtitle="Resets each week">
          {data.repeatable.map((q) => <RepeatableCard key={q.questId} q={q} />)}
        </Section>
      )}
    </div>
  );
}
