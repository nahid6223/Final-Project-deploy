import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import FilmPlayer from '@/features/home/FilmPlayer';
import { filmsService, watchHistoryService } from '@/api/services';
import { toast } from '@/store/uiStore';
import type { GetFilmDto, GetSeriesDto, Guid } from '@/types/api';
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
  const [target, setTarget] = useState<ContentTarget | null>(null);
  const [playing, setPlaying] = useState<GetFilmDto | null>(null);
  const [startAt, setStartAt] = useState(0);

  const close = useCallback(() => setTarget(null), []);

  const play = useCallback((film: GetFilmDto, startPositionSeconds = 0) => {
    if (!film.videoUrl) {
      toast.info('This film isn’t available to stream yet.');
      return;
    }
    setTarget(null); // close the detail modal if Play came from there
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

  const api = useMemo<ContentModalApi>(
    () => ({
      openFilm: (film) => setTarget({ kind: 'film', film }),
      openFilmById: (id) => setTarget({ kind: 'film', id }),
      openSeries: (series) => setTarget({ kind: 'series', series }),
      openSeriesById: (id) => setTarget({ kind: 'series', id }),
      play,
      playFilmById,
      close,
    }),
    [play, playFilmById, close],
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
    </ContentModalContext.Provider>
  );
}
