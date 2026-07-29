import ContentShelf from '@/components/common/ContentShelf';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import { toast } from '@/store/uiStore';
import { posterUrl } from '@/utils/tmdb';
import { useContinueWatching } from './hooks';

/** Continue-watching row with progress bars. Renders nothing when the user is
 *  signed out or has no in-progress titles. */
export default function ContinueWatchingShelf() {
  const { data, isLoading, isError, fetchStatus } = useContinueWatching();

  // disabled query (signed out): idle + no data → render nothing
  if (fetchStatus === 'idle' && !data) return null;

  if (isLoading) {
    return (
      <ContentShelf title="Continue Watching" eyebrow="Pick up where you left off">
        {Array.from({ length: 6 }).map((_, i) => (
          <PosterSkeleton key={i} />
        ))}
      </ContentShelf>
    );
  }

  const items = data ?? [];
  if (isError || items.length === 0) return null;

  return (
    <ContentShelf title="Continue Watching" eyebrow="Pick up where you left off">
      {items.map((item) => (
        <PosterCard
          key={`${item.contentId}-${item.episodeId ?? ''}`}
          title={item.title}
          posterUrl={posterUrl(item.posterUrl)}
          progress={item.progressPercentage}
          subtitle={
            item.mediaType === 'Series' && item.seasonNumber != null
              ? `S${item.seasonNumber}:E${item.episodeNumber ?? ''}`
              : undefined
          }
          onClick={() => toast.info('Resume playback is coming soon.')}
        />
      ))}
    </ContentShelf>
  );
}
