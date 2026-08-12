import ContentShelf from '@/components/common/ContentShelf';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import { useContentModal } from '@/components/content/ContentModalContext';
import { posterUrl } from '@/utils/tmdb';
import { useContinueWatching } from './hooks';

/** Small "S1 · E2" chip shown on a series Continue-Watching card. */
function EpisodeBadge({ season, episode }: { season?: number | null; episode?: number | null }) {
  if (season == null && episode == null) return null;
  return (
    <span className="rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-white ring-1 ring-white/15 backdrop-blur">
      {season != null ? `S${season}` : ''}
      {season != null && episode != null ? ' · ' : ''}
      {episode != null ? `E${episode}` : ''}
    </span>
  );
}

/** Continue-watching row driven by watch history. Films resume at their saved playback
 *  position; series resume the next episode to watch (mid-progress episode, else the next
 *  unwatched one after the last watched) with an "S# · E#" badge. Renders nothing when the
 *  user is signed out or has nothing in progress. */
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
        const isSeries = item.mediaType === 'Series';
        const totalSeconds = item.durationMinutes * 60;
        const pct = totalSeconds > 0 ? Math.min(100, (item.positionSeconds / totalSeconds) * 100) : undefined;
        return (
          <PosterCard
            key={`${item.contentId}-${item.episodeId ?? ''}`}
            title={item.title}
            posterUrl={posterUrl(item.posterUrl)}
            progress={pct}
            subtitle={isSeries ? item.episodeTitle ?? undefined : undefined}
            badge={
              isSeries ? <EpisodeBadge season={item.seasonNumber} episode={item.episodeNumber} /> : undefined
            }
            onClick={() => {
              if (!isSeries) {
                modal.playFilmById(item.contentId, item.positionSeconds);
              } else if (item.episodeId) {
                // Resume the resume-episode the backend selected (mid-progress or next unwatched).
                modal.playEpisodeById(item.episodeId, item.positionSeconds);
              } else {
                modal.openSeriesById(item.contentId);
              }
            }}
          />
        );
      })}
    </ContentShelf>
  );
}
