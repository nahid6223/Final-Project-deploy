import ContentTab from './ContentTab';
import { useSeriesPage } from './hooks';
import { toast } from '@/store/uiStore';
import { year } from '@/utils/tmdb';
import type { GetSeriesDto } from '@/types/api';

export default function SeriesTab() {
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
        genres: s.categoryNames,
        description: s.description,
      })}
      onSelect={() => toast.info('Series details are coming soon.')}
    />
  );
}
