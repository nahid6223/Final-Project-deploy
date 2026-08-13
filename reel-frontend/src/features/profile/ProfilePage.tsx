import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ShinyButton } from '@/components/ui';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import TierBadge from '@/components/common/TierBadge';
import { usersService, reviewsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { paths } from '@/routes/paths';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type { Guid, PublicProfileDto, StatsScope } from '@/types/api';
import { useWrappedStats } from '@/features/statistics/hooks';
import PeriodToggle from '@/features/statistics/PeriodToggle';
import OverviewCards from '@/features/statistics/OverviewCards';
import GenreBreakdownCard from '@/features/statistics/GenreBreakdownCard';
import HighlightsGrid from '@/features/statistics/HighlightsGrid';
import CompletedGridSection from '@/features/statistics/CompletedGridSection';
import FollowListModal from './FollowListModal';
import FollowRequestsModal from './FollowRequestsModal';
import EditProfileModal from './EditProfileModal';
import { usernameColorProps } from './textColorStyles';
import FramedAvatar from '@/components/common/FramedAvatar';
import { accessoryIcon } from '@/features/store/accessoryIcons';

function ProfileAvatar({ name, src, frameName, accessoryName }: { name: string; src?: string | null; frameName?: string | null; accessoryName?: string | null }) {
  const url = posterUrl(src);
  const accSvg = accessoryIcon(accessoryName);
  return (
    <FramedAvatar
      frameName={frameName}
      sizeClass="h-24 w-24 sm:h-28 sm:w-28"
      accessory={accSvg ? <img src={accSvg} alt="" className="h-3/4 w-3/4" /> : undefined}
    >
      <div className="absolute inset-0 flex items-center justify-center font-display text-4xl font-extrabold text-white/90">
        {(name.trim().charAt(0) || '?').toUpperCase()}
      </div>
      {url && (
        <img src={url} alt="" className="relative h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      )}
    </FramedAvatar>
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
  const qc = useQueryClient();

  const [followModal, setFollowModal] = useState<'followers' | 'following' | null>(null);
  const [editing, setEditing] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);

  // Open the requests inbox directly when arriving from a follow-request notification
  // (ActionUrl "/profile?requests=1"), then strip the param so refreshes don't re-open it.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (isOwn && searchParams.get('requests') === '1') {
      setRequestsOpen(true);
      searchParams.delete('requests');
      setSearchParams(searchParams, { replace: true });
    }
  }, [isOwn, searchParams, setSearchParams]);

  // Pending follow requests awaiting the current user's approval (own profile only).
  const requestCountQuery = useQuery({
    queryKey: ['follow-request-count'],
    queryFn: () => usersService.followRequestCount(),
    enabled: isOwn,
    staleTime: 30_000,
  });
  const pendingRequestCount = requestCountQuery.data ?? 0;

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['profile', userId],
    queryFn: () => usersService.getProfile(userId!),
    enabled: !!userId,
    retry: false,
  });

  // A private profile viewed by a non-owner returns 403 — show a private notice
  // rather than the "not found" state. The owner always gets 200 (never 403).
  const isPrivate = extractApiError(error).status === 403;

  // Reviews count for the header — shares the page-1 cache key with ReviewsSection.
  const reviewsCountQuery = useQuery({
    queryKey: ['user-reviews', userId, 1],
    queryFn: () => reviewsService.byUser(userId!, { page: 1, pageSize: 10 }),
    enabled: !!userId && !isPrivate,
  });
  const reviewsCount = reviewsCountQuery.data?.totalCount ?? 0;

  // For a private profile (403), fetch the bare identity so we can still show a
  // name/avatar and a Follow button. Once followed, invalidating ['profile'] refetches
  // and the now-permitted full profile replaces this screen.
  const minimalQuery = useQuery({
    queryKey: ['minimal-profile', userId],
    queryFn: () => usersService.minimalProfile(userId!),
    enabled: !!userId && isPrivate,
  });

  // `following` = true → unfollow / cancel a pending request; false → follow / send request.
  const followMutation = useMutation({
    mutationFn: (following: boolean) => (following ? usersService.unfollow(userId!) : usersService.follow(userId!)),
    onSuccess: (result, following) => {
      qc.invalidateQueries({ queryKey: ['profile', userId] });
      qc.invalidateQueries({ queryKey: ['minimal-profile', userId] });
      // Following a PRIVATE profile creates a pending request rather than granting access.
      if (!following && result && typeof result === 'object' && 'status' in result && result.status === 'pending') {
        toast.success('Follow request sent');
      }
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update follow.'),
  });

  const goToReviews = () => navigate(isOwn ? paths.reviews : paths.userReviews(userId!));

  return (
    <div className="mx-auto max-w-6xl px-6 pb-16">
      {isLoading ? (
        <ProfileSkeleton />
      ) : isPrivate ? (
        <div className="flex flex-col items-center gap-4 pt-16 text-center">
          <ProfileAvatar name={minimalQuery.data?.username ?? '?'} src={minimalQuery.data?.profilePictureUrl} />
          {minimalQuery.data && (
            <h1 className="font-display text-3xl font-extrabold tracking-tightest text-white sm:text-4xl">
              {minimalQuery.data.username}
            </h1>
          )}
          <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 text-sm text-white/50">
            <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current text-white/40">
              <path d="M12 1a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1V6a5 5 0 0 0-5-5zm3 8H9V6a3 3 0 0 1 6 0v3z" />
            </svg>
            This profile is private
          </div>
          <p className="max-w-sm text-sm text-white/45">
            {minimalQuery.data?.hasPendingFollowRequest
              ? `Your follow request is waiting for ${minimalQuery.data?.username ?? 'this user'} to accept.`
              : `Follow ${minimalQuery.data?.username ?? 'this user'} to see their stats, reviews, and activity.`}
          </p>
          {currentUserId && minimalQuery.data && (
            <div className="mt-1">
              {minimalQuery.data.hasPendingFollowRequest ? (
                // Pending request: clicking cancels it (unfollow removes the pending row).
                <button
                  type="button"
                  onClick={() => followMutation.mutate(true)}
                  disabled={followMutation.isPending}
                  className="group rounded-full border border-white/20 px-6 py-2.5 text-sm font-semibold text-white/85 transition-colors hover:border-reel-red/50 hover:text-white disabled:opacity-50"
                >
                  <span className="group-hover:hidden">Requested</span>
                  <span className="hidden group-hover:inline">Cancel request</span>
                </button>
              ) : (
                <ShinyButton onClick={() => followMutation.mutate(false)} disabled={followMutation.isPending}>
                  Follow
                </ShinyButton>
              )}
            </div>
          )}
        </div>
      ) : isError || !data ? (
        <div className="pt-10">
          <EmptyState title="Profile not found" description="This user doesn’t exist or is no longer available." />
        </div>
      ) : (
        <>
          <Header
            profile={data}
            isOwn={isOwn}
            canFollow={!isOwn && !!currentUserId}
            reviewsCount={reviewsCount}
            followPending={followMutation.isPending}
            pendingRequestCount={pendingRequestCount}
            onEdit={() => setEditing(true)}
            onRequestsClick={() => setRequestsOpen(true)}
            onToggleFollow={() => followMutation.mutate(data.isFollowedByMe)}
            onReviewsClick={goToReviews}
            onFollowersClick={() => setFollowModal('followers')}
            onFollowingClick={() => setFollowModal('following')}
          />
          <ProfileStats userId={userId} isOwn={isOwn} />

          {userId && followModal && (
            <FollowListModal open mode={followModal} userId={userId} onClose={() => setFollowModal(null)} />
          )}

          {isOwn && <EditProfileModal open={editing} onClose={() => setEditing(false)} profile={data} />}
          {isOwn && <FollowRequestsModal open={requestsOpen} onClose={() => setRequestsOpen(false)} />}
        </>
      )}
    </div>
  );
}

/** A single clickable count in the Instagram-style stat row. */
function CountStat({ value, label, onClick }: { value: number; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group inline-flex items-baseline gap-1.5 transition-colors">
      <span className="font-display text-xl font-bold text-white">{value}</span>
      <span className="text-sm uppercase tracking-wide text-white/45 transition-colors group-hover:text-white/70">{label}</span>
    </button>
  );
}

function Header({
  profile,
  isOwn,
  canFollow,
  reviewsCount,
  followPending,
  pendingRequestCount,
  onEdit,
  onRequestsClick,
  onToggleFollow,
  onReviewsClick,
  onFollowersClick,
  onFollowingClick,
}: {
  profile: PublicProfileDto;
  isOwn: boolean;
  canFollow: boolean;
  reviewsCount: number;
  followPending: boolean;
  pendingRequestCount: number;
  onEdit: () => void;
  onRequestsClick: () => void;
  onToggleFollow: () => void;
  onReviewsClick: () => void;
  onFollowersClick: () => void;
  onFollowingClick: () => void;
}) {
  const nameFx = usernameColorProps(profile.equippedTextColorName);
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="pt-6">
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:text-left">
        <ProfileAvatar name={profile.username} src={profile.profilePictureUrl} frameName={profile.equippedFrameName} accessoryName={profile.equippedAccessoryName} />
        <div className="min-w-0 flex-1">
          {/* Username left, with the Instagram-style counts centered in the space that remains
              between it and the Edit/Follow button (stats grow to fill + center their content on
              desktop). On mobile everything stacks and stays centered. */}
          <div className="flex flex-col items-center gap-y-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2.5">
              <h1 className={cn('font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl', nameFx.className)} style={nameFx.style}>{profile.username}</h1>
              {profile.equippedEmoji && (
                <span className="text-2xl leading-none" title="Status emoji" aria-label="Status emoji">{profile.equippedEmoji}</span>
              )}
              <TierBadge tier={profile.subscriptionTier} />
            </div>
            <div className="flex items-center justify-center gap-8 sm:flex-1">
              <CountStat value={reviewsCount} label="Reviews" onClick={onReviewsClick} />
              <CountStat value={profile.followersCount} label="Followers" onClick={onFollowersClick} />
              <CountStat value={profile.followingCount} label="Following" onClick={onFollowingClick} />
            </div>
          </div>
          <p className="mt-2 text-sm text-white/40">{joinedLabel(profile.joinedAt)}</p>
          {profile.bio && <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">{profile.bio}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          {isOwn ? (
            <>
              <button
                type="button"
                onClick={onRequestsClick}
                className="relative rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold text-white/80 transition-colors hover:border-white/35 hover:text-white"
              >
                Requests
                {pendingRequestCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-reel-red px-1.5 text-[11px] font-bold leading-none text-white shadow-glow-sm">
                    {pendingRequestCount > 9 ? '9+' : pendingRequestCount}
                  </span>
                )}
              </button>
              <ShinyButton onClick={onEdit}>Edit Profile</ShinyButton>
            </>
          ) : canFollow ? (
            profile.isFollowedByMe ? (
              <button
                type="button"
                onClick={onToggleFollow}
                disabled={followPending}
                className={cn(
                  'rounded-full border border-white/20 px-6 py-2.5 text-sm font-semibold text-white/85 transition-colors hover:border-white/40 hover:text-white disabled:opacity-50',
                )}
              >
                Following
              </button>
            ) : (
              <ShinyButton onClick={onToggleFollow} disabled={followPending}>
                Follow
              </ShinyButton>
            )
          ) : null}
        </div>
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
