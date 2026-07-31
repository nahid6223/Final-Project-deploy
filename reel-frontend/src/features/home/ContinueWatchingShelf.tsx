import ContentShelf from '@/components/common/ContentShelf';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import { useContentModal } from '@/components/content/ContentModalContext';
import { posterUrl } from '@/utils/tmdb';
import { useContinueWatching } from './hooks';

/** Continue-watching row driven by saved playback positions. Poster + title +
 *  resume (click resumes the film at its saved position). Renders nothing when
 *  the user is signed out or has nothing in progress. Season/episode detail lives
 *  in Statistics, not here. */
export default function ContinueWatchingShelf() {
  const { data, isLoading, isError, fetchStatus } = useContinueWatching();
  const modal = useContentModal();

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
      {items.map((item) => {
        const totalSeconds = item.durationMinutes * 60;
        const pct = totalSeconds > 0 ? Math.min(100, (item.positionSeconds / totalSeconds) * 100) : undefined;
        return (
          <PosterCard
            key={`${item.contentId}-${item.episodeId ?? ''}`}
            title={item.title}
            posterUrl={posterUrl(item.posterUrl)}
            progress={pct}
            onClick={() =>
              item.mediaType === 'Film'
                ? modal.playFilmById(item.contentId, item.positionSeconds)
                : modal.openSeriesById(item.contentId)
            }
          />
        );
      })}
    </ContentShelf>
  );
}
