import ContentTab from './ContentTab';
import { useSeriesPage } from './hooks';
import { useContentModal } from '@/components/content/ContentModalContext';
import { year } from '@/utils/tmdb';
import type { GetSeriesDto } from '@/types/api';

export default function SeriesTab() {
  const modal = useContentModal();
  return (
    <ContentTab<GetSeriesDto>
      useData={useSeriesPage}
      toItem={(s) => ({
        id: s.id,
        title: s.title,
        posterUrl: s.posterUrl,
        backdropUrl: s.backdropUrl,
        rating: s.imdbRating ?? s.reelRating,
        year: year(s.releaseDate),
        releaseDate: s.releaseDate,
        genres: s.categoryNames,
        description: s.description,
      })}
      onSelect={(s) => modal.openSeries(s)}
    />
  );
}
