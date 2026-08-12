import { useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend,
  BarChart, Bar,
} from 'recharts';
import { adminDashboardService } from '@/api/services';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type {
  DashboardStatsDto, UserGrowthPointDto, SubscriptionDistributionDto,
  GenrePopularityItemDto, RecentUserDto, RecentContentDto, RecentSubscriptionDto, MrrDto,
} from '@/types/api';

/** Format a major-unit amount as currency (e.g. 12.99 → "$12.99"). */
function formatCurrency(amount: number, currency = 'usd'): string {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency.toUpperCase(), maximumFractionDigits: 2 }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

/* Red-noir chart palette: crimson accent + complementary tones for multi-series data. */
const CRIMSON = '#ef233c';
const TIER_COLORS: Record<'Standard' | 'Pro' | 'ProPlus', string> = {
  Standard: '#64748b', // slate
  Pro: '#ef233c',      // crimson
  ProPlus: '#f5a524',  // amber
};
const AXIS_TICK = { fill: 'rgba(255,255,255,0.5)', fontSize: 12 };
const AXIS_LINE = { stroke: 'rgba(255,255,255,0.12)' };
const TOOLTIP_STYLE = {
  background: '#0b0b0e',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: '0.75rem',
  color: '#fff',
  fontSize: '12px',
} as const;

const STALE = 60_000;

/* ============================== Page ============================== */
export default function AdminDashboardPage() {
  const stats = useQuery({ queryKey: ['dash-stats'], queryFn: adminDashboardService.stats, staleTime: STALE });
  const growth = useQuery({ queryKey: ['dash-growth'], queryFn: () => adminDashboardService.userGrowth(30), staleTime: STALE });
  const subs = useQuery({ queryKey: ['dash-subs'], queryFn: adminDashboardService.subscriptionDistribution, staleTime: STALE });
  const genres = useQuery({ queryKey: ['dash-genres'], queryFn: () => adminDashboardService.genrePopularity(8), staleTime: STALE });
  const recentUsers = useQuery({ queryKey: ['dash-recent-users'], queryFn: () => adminDashboardService.recentUsers(8), staleTime: STALE });
  const recentContent = useQuery({ queryKey: ['dash-recent-content'], queryFn: () => adminDashboardService.recentContent(8), staleTime: STALE });
  const recentSubs = useQuery({ queryKey: ['dash-recent-subs'], queryFn: () => adminDashboardService.recentSubscriptions(8), staleTime: STALE });
  const mrr = useQuery({ queryKey: ['dash-mrr'], queryFn: () => adminDashboardService.mrr(30), staleTime: STALE });

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6">
        <p className="eyebrow mb-1">Overview</p>
        <h2 className="text-2xl font-bold text-white">Dashboard</h2>
        <p className="mt-1 text-sm text-white/50">Live analytics from your catalog, users, and subscriptions.</p>
      </div>

      {/* ---------------- TOP: KPI cards ---------------- */}
      <KpiRow stats={stats.data} mrr={mrr.data} loading={stats.isLoading} />

      {/* ---------------- MIDDLE: charts ---------------- */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ChartCard eyebrow="Users" title="New signups — last 30 days" loading={growth.isLoading}>
          <UserGrowthChart data={growth.data ?? []} />
        </ChartCard>

        <ChartCard eyebrow="Revenue" title="Revenue — last 30 days" loading={mrr.isLoading}>
          {(mrr.data?.paymentCount ?? 0) === 0 ? (
            <EmptyChart
              title="Building up revenue data"
              hint="Your MRR trend will appear here after your first billing cycle records a payment."
            />
          ) : (
            <RevenueChart data={mrr.data!} />
          )}
        </ChartCard>

        <ChartCard eyebrow="Plans" title="Subscription distribution" loading={subs.isLoading}>
          <SubscriptionChart data={subs.data} />
        </ChartCard>

        <ChartCard eyebrow="Taste" title="Most-watched genres" loading={genres.isLoading}>
          {(genres.data?.length ?? 0) === 0 ? (
            <EmptyChart title="Not enough watch data yet" hint="Genre popularity builds up as users complete films and episodes." />
          ) : (
            <GenreChart data={genres.data ?? []} />
          )}
        </ChartCard>
      </div>

      {/* ---------------- BOTTOM: recent activity ---------------- */}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-3">
        <ActivityCard eyebrow="Users" title="Recently registered" loading={recentUsers.isLoading} empty={(recentUsers.data?.length ?? 0) === 0} emptyText="No users yet.">
          {(recentUsers.data ?? []).map((u) => <RecentUserRow key={u.id} user={u} />)}
        </ActivityCard>

        <ActivityCard eyebrow="Catalog" title="Recently added" loading={recentContent.isLoading} empty={(recentContent.data?.length ?? 0) === 0} emptyText="No films or series yet.">
          {(recentContent.data ?? []).map((c) => <RecentContentRow key={`${c.type}-${c.id}`} item={c} />)}
        </ActivityCard>

        <ActivityCard eyebrow="Revenue" title="Recent subscriptions" loading={recentSubs.isLoading} empty={(recentSubs.data?.length ?? 0) === 0} emptyText="No paid subscriptions yet.">
          {(recentSubs.data ?? []).map((s) => <RecentSubRow key={`${s.userId}-${s.startedAt}`} sub={s} />)}
        </ActivityCard>
      </div>
    </div>
  );
}

/* ============================== KPI cards ============================== */
function KpiRow({ stats, mrr, loading }: { stats?: DashboardStatsDto; mrr?: MrrDto; loading: boolean }) {
  if (loading || !stats) {
    return (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-white/5" />)}
      </div>
    );
  }
  const mrrText = mrr ? formatCurrency(mrr.currentMrr, mrr.currency) : '—';
  const mrrSub = mrr && mrr.paymentCount > 0
    ? `across ${stats.paidSubscribers} active subscription${stats.paidSubscribers === 1 ? '' : 's'}`
    : 'building up — no payments yet';
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Total users" value={stats.totalUsers} sub={`+${stats.newUsersThisWeek} this week · +${stats.newUsersToday} today`} />
      <StatCard label="Catalog" value={stats.totalFilms + stats.totalSeries} sub={`${stats.totalFilms} films · ${stats.totalSeries} series`} />
      <StatCard label="Paid subscribers" value={stats.paidSubscribers} sub={`${stats.proSubscribers} Pro · ${stats.proPlusSubscribers} Pro Plus`} />
      <StatCard label="Monthly recurring revenue" value={mrrText} accent sub={mrrSub} />
    </div>
  );
}

function StatCard({ label, value, sub, accent }: { label: string; value: number | string; sub?: string; accent?: boolean }) {
  const display = typeof value === 'number' ? value.toLocaleString() : value;
  return (
    <div className={cn(
      'rounded-2xl border bg-noir-100/70 p-5 backdrop-blur-sm transition-colors',
      accent ? 'border-reel-red/40 shadow-glow-sm' : 'border-white/10',
    )}>
      <p className="text-xs font-medium uppercase tracking-wider text-white/45">{label}</p>
      <p className={cn('mt-2 font-display text-3xl font-extrabold tracking-tight', accent ? 'text-reel-red' : 'text-white')}>
        {display}
      </p>
      {sub && <p className="mt-1.5 truncate text-xs text-white/45">{sub}</p>}
    </div>
  );
}

/* ============================== Card shells ============================== */
function ChartCard({ eyebrow, title, loading, children }: { eyebrow: string; title: string; loading?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-noir-100/70 p-6 backdrop-blur-sm">
      <p className="eyebrow mb-1">{eyebrow}</p>
      <h3 className="mb-5 text-lg font-bold text-white">{title}</h3>
      {loading ? <div className="h-[260px] animate-pulse rounded-xl bg-white/5" /> : children}
    </div>
  );
}

function EmptyChart({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex h-[260px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 text-center">
      <p className="text-sm font-medium text-white/60">{title}</p>
      {hint && <p className="mt-1 max-w-xs px-4 text-xs text-white/35">{hint}</p>}
    </div>
  );
}

/* ============================== Charts ============================== */
function UserGrowthChart({ data }: { data: UserGrowthPointDto[] }) {
  const rows = useMemo(
    () => data.map((d) => ({
      label: new Date(d.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count: d.count,
    })),
    [data],
  );
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="growthLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff6b81" />
            <stop offset="100%" stopColor={CRIMSON} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} minTickGap={28} />
        <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} width={34} />
        <Tooltip contentStyle={TOOLTIP_STYLE} labelStyle={{ color: 'rgba(255,255,255,0.6)' }} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
        <Line type="monotone" dataKey="count" name="Signups" stroke="url(#growthLine)" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: CRIMSON }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function RevenueChart({ data }: { data: MrrDto }) {
  const rows = useMemo(
    () => data.trend.map((d) => ({
      label: new Date(d.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      amount: d.amount,
    })),
    [data.trend],
  );
  const compact = (n: number) => {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: data.currency.toUpperCase(), notation: 'compact', maximumFractionDigits: 1 }).format(n);
    } catch {
      return `$${n}`;
    }
  };
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={rows} margin={{ top: 4, right: 8, bottom: 0, left: -6 }}>
        <defs>
          <linearGradient id="revLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ff6b81" />
            <stop offset="100%" stopColor={CRIMSON} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="label" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} minTickGap={28} />
        <YAxis tickFormatter={compact} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} width={52} />
        <Tooltip
          contentStyle={TOOLTIP_STYLE}
          labelStyle={{ color: 'rgba(255,255,255,0.6)' }}
          cursor={{ stroke: 'rgba(255,255,255,0.15)' }}
          formatter={(v: number) => [formatCurrency(v, data.currency), 'Revenue']}
        />
        <Line type="monotone" dataKey="amount" name="Revenue" stroke="url(#revLine)" strokeWidth={2.5} dot={false} activeDot={{ r: 4, fill: CRIMSON }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function SubscriptionChart({ data }: { data?: SubscriptionDistributionDto }) {
  const rows = useMemo(() => {
    if (!data) return [];
    return [
      { name: 'Standard', value: data.standard, color: TIER_COLORS.Standard },
      { name: 'Pro', value: data.pro, color: TIER_COLORS.Pro },
      { name: 'Pro Plus', value: data.proPlus, color: TIER_COLORS.ProPlus },
    ];
  }, [data]);

  const total = rows.reduce((s, r) => s + r.value, 0);
  if (total === 0) return <EmptyChart title="No users yet" />;

  return (
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie data={rows} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={62} outerRadius={92} paddingAngle={2} stroke="none">
          {rows.map((r) => <Cell key={r.name} fill={r.color} />)}
        </Pie>
        <Tooltip contentStyle={TOOLTIP_STYLE} itemStyle={{ color: '#fff' }} />
        <Legend
          verticalAlign="bottom"
          iconType="circle"
          formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{value}</span>}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}

function GenreChart({ data }: { data: GenrePopularityItemDto[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 8 }}>
        <defs>
          <linearGradient id="genreBar" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={CRIMSON} stopOpacity={0.55} />
            <stop offset="100%" stopColor={CRIMSON} stopOpacity={1} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} />
        <YAxis type="category" dataKey="genre" tick={AXIS_TICK} axisLine={AXIS_LINE} tickLine={false} width={96} />
        <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
        <Bar dataKey="count" name="Watches" fill="url(#genreBar)" radius={[0, 5, 5, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/* ============================== Recent activity ============================== */
function ActivityCard({ eyebrow, title, loading, empty, emptyText, children }: {
  eyebrow: string; title: string; loading?: boolean; empty?: boolean; emptyText: string; children: ReactNode;
}) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/10 bg-noir-100/70 p-6 backdrop-blur-sm">
      <p className="eyebrow mb-1">{eyebrow}</p>
      <h3 className="mb-4 text-base font-bold text-white">{title}</h3>
      {loading ? (
        <div className="space-y-2.5">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded-lg bg-white/5" />)}</div>
      ) : empty ? (
        <p className="py-6 text-center text-sm text-white/40">{emptyText}</p>
      ) : (
        <ul className="divide-y divide-white/5">{children}</ul>
      )}
    </div>
  );
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.max(0, Date.now() - then);
  const m = Math.floor(diff / 60_000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  if (m > 0) return `${m}m ago`;
  return 'just now';
}

function RecentUserRow({ user }: { user: RecentUserDto }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-sheen text-xs font-bold text-white">
        {(user.username || '?').charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white/90">{user.username}</p>
        <p className="truncate text-xs text-white/40">{user.email}</p>
      </div>
      <span className="shrink-0 font-mono text-[11px] text-white/35">{timeAgo(user.createdAt)}</span>
    </li>
  );
}

function RecentContentRow({ item }: { item: RecentContentDto }) {
  const src = posterUrl(item.posterUrl, 'w342');
  return (
    <li className="flex items-center gap-3 py-2.5">
      {src ? (
        <img src={src} alt="" className="h-11 w-8 shrink-0 rounded-md object-cover ring-1 ring-white/10" loading="lazy" />
      ) : (
        <div className="flex h-11 w-8 shrink-0 items-center justify-center rounded-md bg-white/5 text-[10px] text-white/30 ring-1 ring-white/10">
          {item.title.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white/90">{item.title}</p>
        <span className={cn('rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
          item.type === 'Film' ? 'bg-reel-red/15 text-reel-red-soft' : 'bg-white/10 text-white/55')}>
          {item.type}
        </span>
      </div>
      <span className="shrink-0 font-mono text-[11px] text-white/35">{timeAgo(item.createdAt)}</span>
    </li>
  );
}

function RecentSubRow({ sub }: { sub: RecentSubscriptionDto }) {
  const label = sub.tier === 'ProPlus' ? 'Pro Plus' : 'Pro';
  return (
    <li className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white/90">{sub.username}</p>
      </div>
      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
        sub.tier === 'ProPlus' ? 'bg-amber-400/15 text-amber-300' : 'bg-reel-red/15 text-reel-red-soft')}>
        {label}
      </span>
      <span className="shrink-0 font-mono text-[11px] text-white/35">{timeAgo(sub.startedAt)}</span>
    </li>
  );
}
