import ContentShelf from '@/components/common/ContentShelf';
import { PosterCard } from '@/components/ui';
import { PosterSkeleton } from '@/components/ui/Skeleton';
import type { PagedResult } from '@/types/api';

interface ShelfCard {
  key: string;
  title: string;
  posterUrl?: string | null;
  rating?: number | null;
  subtitle?: string;
  progress?: number;
}

interface ShelfProps<T> {
  title: string;
  eyebrow?: string;
  query: { data?: PagedResult<T>; isLoading: boolean; isError: boolean };
  toCard: (item: T) => ShelfCard;
  onSelect?: (item: T) => void;
}

/**
 * A titled horizontal shelf backed by a paginated query. Shows shimmer
 * skeletons while loading and quietly hides itself when errored or empty so the
 * Home page never shows dead rows.
 */
export default function Shelf<T>({ title, eyebrow, query, toCard, onSelect }: ShelfProps<T>) {
  const { data, isLoading, isError } = query;

  if (isLoading) {
    return (
      <ContentShelf title={title} eyebrow={eyebrow}>
        {Array.from({ length: 8 }).map((_, i) => (
          <PosterSkeleton key={i} />
        ))}
      </ContentShelf>
    );
  }

  const items = data?.items ?? [];
  if (isError || items.length === 0) return null;

  return (
    <ContentShelf title={title} eyebrow={eyebrow}>
      {items.map((item) => {
        const card = toCard(item);
        return (
          <PosterCard
            key={card.key}
            title={card.title}
            posterUrl={card.posterUrl}
            rating={card.rating}
            subtitle={card.subtitle}
            progress={card.progress}
            onClick={() => onSelect?.(item)}
          />
        );
      })}
    </ContentShelf>
  );
}
