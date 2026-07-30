import { useState } from 'react';
import ContentTab from './ContentTab';
import { useFilmsPage } from './hooks';
import FilmModal from '@/features/home/FilmModal';
import { year } from '@/utils/tmdb';
import type { GetFilmDto } from '@/types/api';

export default function MoviesTab() {
  const [selected, setSelected] = useState<GetFilmDto | null>(null);
  return (
    <>
      <ContentTab<GetFilmDto>
        useData={useFilmsPage}
        toItem={(f) => ({
          id: f.id,
          title: f.title,
          posterUrl: f.posterUrl,
          backdropUrl: f.backdropUrl,
          rating: f.imdbRating ?? f.reelRating,
          year: year(f.releaseDate),
          genres: f.categoryNames,
          description: f.description,
        })}
        onSelect={setSelected}
      />
      <FilmModal film={selected} onClose={() => setSelected(null)} />
    </>
  );
}
