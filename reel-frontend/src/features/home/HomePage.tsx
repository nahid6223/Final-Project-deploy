import { useState } from 'react';
import Hero from './Hero';
import Shelf from './Shelf';
import ContinueWatchingShelf from './ContinueWatchingShelf';
import FilmModal from './FilmModal';
import FilmPlayer from './FilmPlayer';
import { useMixedShelf, type MixedShelfItem } from './hooks';
import type { GetFilmDto } from '@/types/api';
import { posterUrl } from '@/utils/tmdb';
import { toast } from '@/store/uiStore';

/** Small "Series" tag shown on series cards so mixed rows stay distinguishable. */
const SeriesBadge = () => (
  <span className="rounded-md bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white/90 ring-1 ring-white/15 backdrop-blur">
    Series
  </span>
);

/** The client Home: featured hero, continue-watching, and shelves that MIX films
 *  and series together (standard streaming UX), all from the real endpoints. */
export default function HomePage() {
  const trending = useMixedShelf('trending');
  const popular = useMixedShelf('popular');
  const topRated = useMixedShelf('imdb');
  const newest = useMixedShelf('newest');

  const [selected, setSelected] = useState<GetFilmDto | null>(null);
  const [playing, setPlaying] = useState<GetFilmDto | null>(null);

  // Feature a RANDOM film from the trending shelf (the hero is film-only — it plays a
  // trailer/video), fresh on each visit. Seed fixed once per mount so the hero is stable
  // while browsing but re-rolls on reload; degrades gracefully with sparse data.
  const [seed] = useState(Math.random);
  const trendingFilms = (trending.data?.items ?? [])
    .filter((m) => m.kind === 'film')
    .map((m) => m.film!);
  const featured = trendingFilms.length
    ? trendingFilms[Math.floor(seed * trendingFilms.length)]
    : undefined;

  // Hero "Play" starts the actual film via its VideoUrl; the trailer is only the
  // background/More-Info preview. Gracefully toast when a film has no stream.
  const playFilm = (film: GetFilmDto) => {
    if (!film.videoUrl) return toast.info('This film isn’t available to stream yet.');
    setSelected(null); // close the detail modal if Play was pressed from there
    setPlaying(film);
  };

  const mixedCard = (m: MixedShelfItem) => ({
    key: m.id,
    title: m.title,
    posterUrl: posterUrl(m.posterUrl),
    rating: m.rating,
    subtitle: m.subtitle,
    badge: m.kind === 'series' ? <SeriesBadge /> : undefined,
  });

  // films open the detail modal; series aren't browsable yet (no detail view)
  const openItem = (m: MixedShelfItem) => {
    if (m.kind === 'series') return toast.info('Series details are coming soon.');
    if (m.film) setSelected(m.film);
  };

  return (
    <div>
      <Hero film={featured} isLoading={trending.isLoading} onPlay={playFilm} onMoreInfo={setSelected} />

      <div className="mx-auto max-w-6xl space-y-14 px-6 pb-10">
        <ContinueWatchingShelf />

        <Shelf title="Trending Now" eyebrow="What everyone’s watching" query={trending} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="Popular" eyebrow="Fan favourites" query={popular} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="Top Rated" eyebrow="Recommended for you" query={topRated} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="New Releases" eyebrow="Fresh on REEL" query={newest} toCard={mixedCard} onSelect={openItem} />
      </div>

      <FilmModal film={selected} onClose={() => setSelected(null)} onPlay={playFilm} />
      <FilmPlayer film={playing} onClose={() => setPlaying(null)} />
    </div>
  );
}
