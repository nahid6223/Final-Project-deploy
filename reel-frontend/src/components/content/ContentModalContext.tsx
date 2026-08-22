import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import FilmPlayer from '@/features/home/FilmPlayer';
import VideoPlayerOverlay from '@/components/common/VideoPlayerOverlay';
import { filmsService, episodesService, watchHistoryService } from '@/api/services';
import { isPlayable, handlePlayClick } from '@/utils/video';
import { toast } from '@/store/uiStore';
import type { GetFilmDto, GetSeriesDto, GetEpisodeDto, Guid } from '@/types/api';
import ContentDetailModal, { type ContentTarget } from './ContentDetailModal';

interface ContentModalApi {
  openFilm: (film: GetFilmDto) => void;
  openFilmById: (id: Guid) => void;
  openSeries: (series: GetSeriesDto) => void;
  openSeriesById: (id: Guid) => void;
  /** Play a film, optionally resuming at a saved position (seconds). */
  play: (film: GetFilmDto, startPositionSeconds?: number) => void;
  /** Fetch a film by id then play it (used by Continue Watching resume). */
  playFilmById: (id: Guid, startPositionSeconds?: number) => void;
  /** Play an episode, optionally resuming at a saved position (seconds). */
  playEpisode: (episode: GetEpisodeDto, startPositionSeconds?: number) => void;
  /** Fetch an episode by id then play it (used by Continue Watching + series episode lists). */
  playEpisodeById: (id: Guid, startPositionSeconds?: number) => void;
  close: () => void;
}

const ContentModalContext = createContext<ContentModalApi | null>(null);

/** Opens the shared content detail modal (and film player) from anywhere in the
 *  client shell. Wrap client routes with <ContentModalProvider>. */
export function useContentModal(): ContentModalApi {
  const ctx = useContext(ContentModalContext);
  if (!ctx) throw new Error('useContentModal must be used within <ContentModalProvider>');
  return ctx;
}

export function ContentModalProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [target, setTarget] = useState<ContentTarget | null>(null);
  const [playing, setPlaying] = useState<GetFilmDto | null>(null);
  const [startAt, setStartAt] = useState(0);
  // Episode playback is independent of the film player (its own overlay), so an episode
  // can be resumed straight from the Continue Watching shelf or on top of the series modal.
  const [playingEpisode, setPlayingEpisode] = useState<GetEpisodeDto | null>(null);
  const [episodeStartAt, setEpisodeStartAt] = useState(0);
  // Mirrors the playing episode so the player's final on-close position save still has a target
  // AFTER `playingEpisode` is cleared (closing sets state to null before the overlay flushes).
  const playingEpisodeRef = useRef<GetEpisodeDto | null>(null);

  const close = useCallback(() => setTarget(null), []);

  const play = useCallback((film: GetFilmDto, startPositionSeconds = 0) => {
    if (!film.videoUrl) {
      toast.info('This film isn’t available to stream yet.');
      return;
    }
    setTarget(null); // close the detail modal if Play came from there
    // Telegram links can't be embedded — open in a new tab instead of the player.
    if (handlePlayClick(film.videoUrl)) return;
    setStartAt(Math.max(0, Math.floor(startPositionSeconds)));
    setPlaying(film);
  }, []);

  const playFilmById = useCallback(
    (id: Guid, startPositionSeconds = 0) => {
      filmsService
        .get(id)
        .then((film) => play(film, startPositionSeconds))
        .catch(() => toast.error('Could not open this film.'));
    },
    [play],
  );

  const playEpisode = useCallback((episode: GetEpisodeDto, startPositionSeconds = 0) => {
    // Telegram links can't be embedded — open in a new tab instead of the overlay player.
    if (handlePlayClick(episode.videoUrl)) return;
    if (!isPlayable(episode.videoUrl)) {
      toast.info('This episode isn’t available to stream yet.');
      return;
    }
    // Note: unlike films, we DON'T close the detail modal — the player sits above it so
    // the user returns to the series view when they close the episode.
    playingEpisodeRef.current = episode;
    setEpisodeStartAt(Math.max(0, Math.floor(startPositionSeconds)));
    setPlayingEpisode(episode);
  }, []);

  const playEpisodeById = useCallback(
    (id: Guid, startPositionSeconds = 0) => {
      episodesService
        .get(id)
        .then((episode) => playEpisode(episode, startPositionSeconds))
        .catch(() => toast.error('Could not open this episode.'));
    },
    [playEpisode],
  );

  const api = useMemo<ContentModalApi>(
    () => ({
      openFilm: (film) => setTarget({ kind: 'film', film }),
      openFilmById: (id) => setTarget({ kind: 'film', id }),
      openSeries: (series) => setTarget({ kind: 'series', series }),
      openSeriesById: (id) => setTarget({ kind: 'series', id }),
      play,
      playFilmById,
      playEpisode,
      playEpisodeById,
      close,
    }),
    [play, playFilmById, playEpisode, playEpisodeById, close],
  );

  return (
    <ContentModalContext.Provider value={api}>
      {children}
      <ContentDetailModal target={target} onClose={close} onPlay={play} />
      <FilmPlayer
        film={playing}
        startPositionSeconds={startAt}
        onClose={() => setPlaying(null)}
        onProgress={
          playing
            ? (seconds) => {
                // silent, fire-and-forget; failures are swallowed by the service
                void watchHistoryService.saveProgress({ filmId: playing.id, positionSeconds: seconds });
              }
            : undefined
        }
      />
      <VideoPlayerOverlay
        open={!!playingEpisode}
        url={playingEpisode?.videoUrl}
        title={playingEpisode?.title}
        sourceKey={playingEpisode?.id}
        startPositionSeconds={episodeStartAt}
        onClose={() => {
          setPlayingEpisode(null);
          // The just-closed episode saved a fresh PositionSeconds — refresh watch history (so the
          // series list resumes at the right spot next time) and Continue Watching. Prefix-matched
          // so it covers every user's cached query key.
          qc.invalidateQueries({ queryKey: ['watch-history'] });
          qc.invalidateQueries({ queryKey: ['continue-watching'] });
        }}
        onProgress={(seconds) => {
          // Read from the ref (not `playingEpisode`) so the FINAL save on close still fires —
          // by then `playingEpisode` state has been nulled, but the ref still holds the episode.
          const ep = playingEpisodeRef.current;
          if (ep) {
            // silent playback-position save so the episode resumes + surfaces in Continue Watching
            void watchHistoryService.saveProgress({ episodeId: ep.id, positionSeconds: seconds });
          }
        }}
      />
    </ContentModalContext.Provider>
  );
}
