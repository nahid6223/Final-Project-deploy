import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { usersService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { paths } from '@/routes/paths';
import ReviewsSection from './ReviewsSection';

/**
 * Standalone reviews page — own reviews (/reviews) or any user's (/users/:id/reviews).
 * Reuses the same ReviewsSection UI as the Profile page (poster, title, rating, text,
 * date, opens the shared ContentDetailModal on click).
 */
export default function ReviewsPage() {
  const { id } = useParams();
  const currentUserId = useCurrentUserId();
  const userId = id ?? currentUserId ?? undefined;
  const isOwn = !!userId && userId === currentUserId;
  const navigate = useNavigate();

  // Bare identity for the heading (works even for private profiles). Own page skips it.
  const { data: minimal } = useQuery({
    queryKey: ['minimal-profile', userId],
    queryFn: () => usersService.minimalProfile(userId!),
    enabled: !!userId && !isOwn,
  });

  const title = isOwn ? 'Your Reviews' : minimal ? `${minimal.username}’s Reviews` : 'Reviews';

  return (
    <div className="mx-auto max-w-4xl px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="pt-8"
      >
        <p className="eyebrow mb-3">Reviews</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">{title}</h1>
        {!isOwn && userId && (
          <button
            type="button"
            onClick={() => navigate(paths.user(userId))}
            className="mt-2 text-sm text-white/45 transition-colors hover:text-white/70"
          >
            ← Back to profile
          </button>
        )}
      </motion.div>

      <div className="mt-8">
        <ReviewsSection userId={userId} isOwn={isOwn} />
      </div>
    </div>
  );
}
