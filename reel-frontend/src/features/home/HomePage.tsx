import { useState } from 'react';
import Hero from './Hero';
import Shelf from './Shelf';
import ContinueWatchingShelf from './ContinueWatchingShelf';
import FilmModal from './FilmModal';
import FilmPlayer from './FilmPlayer';
import { useFilmShelf, useSeriesShelf } from './hooks';
import type { GetFilmDto, GetSeriesDto } from '@/types/api';
import { posterUrl } from '@/utils/tmdb';
import { toast } from '@/store/uiStore';

/** The client Home: featured hero, continue-watching, and film/series shelves —
 *  all from the real paginated endpoints with real poster art. */
export default function HomePage() {
  const trending = useFilmShelf('trending');
  const popular = useFilmShelf('popular');
  const topRated = useFilmShelf('imdb');
  const newest = useFilmShelf('newest');
  const popularSeries = useSeriesShelf('popular');

  const [selected, setSelected] = useState<GetFilmDto | null>(null);
  const [playing, setPlaying] = useState<GetFilmDto | null>(null);

  // Feature a RANDOM film from the trending shelf, fresh on each visit. The seed is
  // fixed once per mount (not re-rolled on every render), so the hero stays stable
  // while you interact with the page but changes when you revisit / reload. Degrades
  // gracefully with sparse data (1 item → always that one; 0 → handled by the Hero).
  const [seed] = useState(Math.random);
  const trendingItems = trending.data?.items ?? [];
  const featured = trendingItems.length
    ? trendingItems[Math.floor(seed * trendingItems.length)]
    : undefined;

  // Hero "Play" starts the actual film via its VideoUrl; the trailer is only the
  // background/More-Info preview. Gracefully toast when a film has no stream.
  const playFilm = (film: GetFilmDto) => {
    if (!film.videoUrl) return toast.info('This film isn’t available to stream yet.');
    setSelected(null); // close the detail modal if Play was pressed from there
    setPlaying(film);
  };

  const filmCard = (f: GetFilmDto) => ({
    key: f.id,
    title: f.title,
    posterUrl: posterUrl(f.posterUrl),
    rating: f.imdbRating ?? f.reelRating,
  });
  const seriesCard = (s: GetSeriesDto) => ({
    key: s.id,
    title: s.title,
    posterUrl: posterUrl(s.posterUrl),
    rating: s.imdbRating ?? s.reelRating,
    subtitle: `${s.seasonsCount} season${s.seasonsCount === 1 ? '' : 's'}`,
  });

  return (
    <div>
      <Hero film={featured} isLoading={trending.isLoading} onPlay={playFilm} onMoreInfo={setSelected} />

      <div className="mx-auto max-w-6xl space-y-14 px-6 pb-10">
        <ContinueWatchingShelf />

        <Shelf title="Trending Now" eyebrow="What everyone’s watching" query={trending} toCard={filmCard} onSelect={setSelected} />
        <Shelf title="Popular" eyebrow="Fan favourites" query={popular} toCard={filmCard} onSelect={setSelected} />
        <Shelf title="Top Rated" eyebrow="Recommended for you" query={topRated} toCard={filmCard} onSelect={setSelected} />
        <Shelf title="New Releases" eyebrow="Fresh on REEL" query={newest} toCard={filmCard} onSelect={setSelected} />
        <Shelf
          title="Popular Series"
          eyebrow="Binge-worthy"
          query={popularSeries}
          toCard={seriesCard}
          onSelect={() => toast.info('Series details are coming soon.')}
        />
      </div>

      <FilmModal film={selected} onClose={() => setSelected(null)} onPlay={playFilm} />
      <FilmPlayer film={playing} onClose={() => setPlaying(null)} />
    </div>
  );
}
