import ContentTab from './ContentTab';
import { useFilmsPage } from './hooks';
import { useContentModal } from '@/components/content/ContentModalContext';
import { year } from '@/utils/tmdb';
import type { GetFilmDto } from '@/types/api';

export default function MoviesTab() {
  const modal = useContentModal();
  return (
    <ContentTab<GetFilmDto>
      useData={useFilmsPage}
      toItem={(f) => ({
        id: f.id,
        title: f.title,
        posterUrl: f.posterUrl,
        backdropUrl: f.backdropUrl,
        rating: f.imdbRating ?? f.reelRating,
        year: year(f.releaseDate),
        releaseDate: f.releaseDate,
        genres: f.categoryNames,
        description: f.description,
      })}
      onSelect={(f) => modal.openFilm(f)}
    />
  );
}
