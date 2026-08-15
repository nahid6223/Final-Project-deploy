import { useState } from 'react';
import Hero from './Hero';
import Shelf from './Shelf';
import ContinueWatchingShelf from './ContinueWatchingShelf';
import ComingSoonShelf from './ComingSoonShelf';
import HomeChampionsRow from './HomeChampionsRow';
import { useMixedShelf, type MixedShelfItem } from './hooks';
import { useContentModal } from '@/components/content/ContentModalContext';
import { posterUrl } from '@/utils/tmdb';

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

  const modal = useContentModal();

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

  const mixedCard = (m: MixedShelfItem) => ({
    key: m.id,
    title: m.title,
    posterUrl: posterUrl(m.posterUrl),
    rating: m.rating,
    subtitle: m.subtitle,
    releaseDate: m.releaseDate,
    badge: m.kind === 'series' ? <SeriesBadge /> : undefined,
  });

  // both films and series open the shared detail modal
  const openItem = (m: MixedShelfItem) => {
    if (m.kind === 'series' && m.series) return modal.openSeries(m.series);
    if (m.film) modal.openFilm(m.film);
  };

  return (
    <div>
      <Hero film={featured} isLoading={trending.isLoading} onPlay={modal.play} onMoreInfo={modal.openFilm} />

      <div className="mx-auto max-w-6xl space-y-14 px-6 pb-10">
        <ContinueWatchingShelf />

        {/* Weekly Movie Vote winner + reigning Duel champion. Hides entirely when
            neither exists yet, so a fresh catalog never shows a blank row. */}
        <HomeChampionsRow />

        <ComingSoonShelf />

        <Shelf title="Trending Now" eyebrow="What everyone’s watching" query={trending} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="Popular" eyebrow="Fan favourites" query={popular} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="Top Rated" eyebrow="Recommended for you" query={topRated} toCard={mixedCard} onSelect={openItem} />
        <Shelf title="New Releases" eyebrow="Fresh on REEL" query={newest} toCard={mixedCard} onSelect={openItem} />
      </div>
    </div>
  );
}
