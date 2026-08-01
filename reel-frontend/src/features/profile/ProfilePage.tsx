import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import { usersService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
import type { Guid, PublicProfileDto, StatsScope } from '@/types/api';
import { useWrappedStats } from '@/features/statistics/hooks';
import PeriodToggle from '@/features/statistics/PeriodToggle';
import OverviewCards from '@/features/statistics/OverviewCards';
import GenreBreakdownCard from '@/features/statistics/GenreBreakdownCard';
import HighlightsGrid from '@/features/statistics/HighlightsGrid';
import CompletedGridSection from '@/features/statistics/CompletedGridSection';
import ReviewsSection from './ReviewsSection';

function ProfileAvatar({ name, src }: { name: string; src?: string | null }) {
  const url = posterUrl(src);
  return (
    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full bg-red-sheen ring-1 ring-white/10 sm:h-28 sm:w-28">
      <div className="absolute inset-0 flex items-center justify-center font-display text-4xl font-extrabold text-white/90">
        {(name.trim().charAt(0) || '?').toUpperCase()}
      </div>
      {url && (
        <img src={url} alt="" className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      )}
    </div>
  );
}

function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="font-display text-2xl font-bold tracking-tight text-white">{title}</h2>
      {hint && <span className="text-sm text-white/40">{hint}</span>}
    </div>
  );
}

function joinedLabel(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `Joined ${d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
}

/** Shared profile page — own profile (/profile) or any user's public profile
 *  (/users/:id). Header + that profile owner's full stats. */
export default function ProfilePage() {
  const { id } = useParams();
  const currentUserId = useCurrentUserId();
  const userId = id ?? currentUserId ?? undefined;
  const isOwn = !!userId && userId === currentUserId;
  const navigate = useNavigate();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => usersService.getProfile(userId!),
    enabled: !!userId,
    retry: false,
  });

  // A private profile viewed by a non-owner returns 403 — show a private notice
  // rather than the "not found" state. The owner always gets 200 (never 403).
  const isPrivate = extractApiError(error).status === 403;

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {isLoading ? (
        <ProfileSkeleton />
      ) : isPrivate ? (
        <div className="pt-10">
          <EmptyState
            title="This profile is private"
            description="This user has chosen to keep their profile private."
            icon={
              <svg width="24" height="24" viewBox="0 0 24 24" className="fill-current">
                <path d="M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5zm3 8H9V6a3 3 0 0 1 6 0v3z" />
              </svg>
            }
          />
        </div>
      ) : isError || !data ? (
        <div className="pt-10">
          <EmptyState title="Profile not found" description="This user doesn’t exist or is no longer available." />
        </div>
      ) : (
        <>
          <Header profile={data} isOwn={isOwn} onEdit={() => navigate(paths.settings)} />
          <ProfileStats userId={userId} isOwn={isOwn} />
          <section className="mt-14">
            <h2 className="mb-6 font-display text-3xl font-extrabold tracking-tightest text-white">
              {isOwn ? 'Your reviews' : 'Reviews'}
            </h2>
            <ReviewsSection userId={userId} isOwn={isOwn} />
          </section>
        </>
      )}
    </div>
  );
}

function Header({ profile, isOwn, onEdit }: { profile: PublicProfileDto; isOwn: boolean; onEdit: () => void }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="pt-6">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
        <ProfileAvatar name={profile.username} src={profile.profilePictureUrl} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">{profile.username}</h1>
          <p className="mt-1 text-sm text-white/40">{joinedLabel(profile.joinedAt)}</p>
          {profile.bio && <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">{profile.bio}</p>}
        </div>
        {isOwn && (
          <div className="shrink-0">
            <ShinyButton onClick={onEdit}>Edit Profile</ShinyButton>
          </div>
        )}
      </div>
    </motion.div>
  );
}

/** The relocated Statistics content (everything except the in-progress-series section). */
function ProfileStats({ userId, isOwn }: { userId: Guid | undefined; isOwn: boolean }) {
  const [scope, setScope] = useState<StatsScope>('year');
  const { data: stats, isLoading, isError, refetch } = useWrappedStats(userId, scope);

  return (
    <section className="mt-14">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h2 className="font-display text-3xl font-extrabold tracking-tightest text-white">
          {isOwn ? 'Your stats' : 'Stats'}
        </h2>
        <PeriodToggle value={scope} onChange={setScope} />
      </div>

      {isLoading && <StatsSkeleton />}

      {isError && !isLoading && (
        <EmptyState
          title="Couldn't load stats"
          description="Something went wrong. Please try again."
          action={
            <button
              onClick={() => refetch()}
              className="rounded-full border border-reel-red/50 bg-reel-red/15 px-5 py-2 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red/25"
            >
              Retry
            </button>
          }
        />
      )}

      {stats && !isLoading && !isError && (
        <motion.div
          key={scope}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-12"
        >
          <OverviewCards stats={stats} />

          <div>
            <SectionHeading title="Completed" hint={scope === 'year' ? 'Finished this year' : 'Everything finished'} />
            <CompletedGridSection userId={userId} scope={scope} />
          </div>

          <div>
            <SectionHeading title="Taste" />
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-1">
                <GenreBreakdownCard items={stats.genreBreakdown} />
              </div>
              <div className="lg:col-span-2">
                <HighlightsGrid stats={stats} />
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </section>
  );
}

function StatsSkeleton() {
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="pt-6">
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <Skeleton className="h-24 w-24 rounded-full sm:h-28 sm:w-28" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-4 w-32" />
        </div>
      </div>
      <div className="mt-8 grid grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
    </div>
  );
}
