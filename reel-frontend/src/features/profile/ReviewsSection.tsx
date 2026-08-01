import { useEffect, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import RatingStars from '@/components/ui/RatingStars';
import Skeleton from '@/components/ui/Skeleton';
import PaginationBar from '@/components/common/PaginationBar';
import EmptyState from '@/components/common/EmptyState';
import { useContentModal } from '@/components/content/ContentModalContext';
import { reviewsService } from '@/api/services';
import { posterUrl } from '@/utils/tmdb';
import type { GetReviewDto, Guid } from '@/types/api';

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** A single review row: title poster + title + the reviewer's rating and text. */
function ReviewCard({ review, onOpen }: { review: GetReviewDto; onOpen: () => void }) {
  const title = review.filmTitle ?? review.seriesTitle ?? 'Untitled';
  const kindLabel = review.filmId ? 'Film' : 'Series';
  const poster = posterUrl(review.posterUrl, 'w342');

  return (
    <div className="flex gap-4 rounded-2xl border border-white/5 bg-noir-100/40 p-4">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${title}`}
        className="group relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-lg bg-noir-300 ring-1 ring-white/10 sm:w-20"
      >
        {poster ? (
          <img src={poster} alt={title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <span className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] font-medium text-white/40">{title}</span>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <button type="button" onClick={onOpen} className="min-w-0 text-left">
            <h4 className="truncate font-semibold text-white transition-colors hover:text-reel-red">{title}</h4>
            <span className="text-xs uppercase tracking-wide text-white/35">{kindLabel}</span>
          </button>
          <span className="shrink-0 text-xs text-white/35">{formatDate(review.createdAt)}</span>
        </div>

        {typeof review.rating === 'number' && (
          <div className="mt-2 flex items-center gap-2">
            <RatingStars value={review.rating} max={10} size={14} />
            <span className="text-xs font-medium text-white/60">{review.rating}/10</span>
          </div>
        )}

        {review.comment && <p className="mt-2 text-sm leading-relaxed text-white/70">{review.comment}</p>}
      </div>
    </div>
  );
}

/** The profile owner's written reviews — public, paginated, opens the shared modal. */
export default function ReviewsSection({ userId, isOwn }: { userId: Guid | undefined; isOwn: boolean }) {
  const [page, setPage] = useState(1);
  const modal = useContentModal();

  useEffect(() => {
    setPage(1);
  }, [userId]);

  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['user-reviews', userId, page],
    queryFn: () => reviewsService.byUser(userId!, { page, pageSize: 10 }),
    enabled: !!userId,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const items = data?.items ?? [];

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (isError) {
    return <EmptyState title="Couldn't load reviews" description="Please try again in a moment." />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title={isOwn ? 'You haven’t written any reviews' : 'No reviews yet'}
        description={
          isOwn
            ? 'Open any film or series and rate it under “Your Review” to see it here.'
            : 'This user hasn’t reviewed anything yet.'
        }
      />
    );
  }

  return (
    <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }} className="space-y-3">
        {items.map((r) => (
          <ReviewCard
            key={r.id}
            review={r}
            onOpen={() => (r.filmId ? modal.openFilmById(r.filmId) : r.seriesId ? modal.openSeriesById(r.seriesId) : undefined)}
          />
        ))}
      </motion.div>

      <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-6" />
    </div>
  );
}
