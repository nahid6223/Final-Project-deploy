import VideoPlayerOverlay from '@/components/common/VideoPlayerOverlay';
import type { GetFilmDto } from '@/types/api';

/**
 * Fullscreen in-app player for the ACTUAL film (`videoUrl`). Thin wrapper around
 * the shared {@link VideoPlayerOverlay}: resumes at `startPositionSeconds` and
 * reports playback position via `onProgress` so Home "Continue Watching" can pick
 * up where the user left off. Silent and independent of the manual "Watched" system.
 */
export default function FilmPlayer({
  film,
  onClose,
  startPositionSeconds = 0,
  onProgress,
}: {
  film: GetFilmDto | null;
  onClose: () => void;
  startPositionSeconds?: number;
  onProgress?: (seconds: number) => void;
}) {
  return (
    <VideoPlayerOverlay
      open={!!film}
      url={film?.videoUrl}
      title={film?.title}
      sourceKey={film?.id}
      startPositionSeconds={startPositionSeconds}
      onProgress={onProgress}
      onClose={onClose}
    />
  );
}
