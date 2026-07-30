import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import Skeleton from '@/components/ui/Skeleton';
import EmptyState from '@/components/common/EmptyState';
import PaginationBar from '@/components/common/PaginationBar';
import FilterDropdown, { type DropdownOption } from './FilterDropdown';
import { useActorsPage } from './hooks';
import { Gender } from '@/types/enums';
import { posterUrl } from '@/utils/tmdb';
import { paths } from '@/routes/paths';
import type { ActorQuery } from '@/types/api';

const PAGE_SIZE = 24;

const GENDER_OPTIONS: DropdownOption[] = [
  { value: '', label: 'All genders' },
  { value: String(Gender.Male), label: 'Male' },
  { value: String(Gender.Female), label: 'Female' },
];
const OSCAR_OPTIONS: DropdownOption[] = [
  { value: '', label: 'All actors' },
  { value: 'oscar', label: 'Oscar winners' },
];
const SORT_OPTIONS: DropdownOption[] = [
  { value: 'popular', label: 'Popular' },
  { value: 'az', label: 'A–Z' },
  { value: 'youngest', label: 'Youngest' },
  { value: 'oldest', label: 'Oldest' },
];

/** Actors browse: uniform circular photo + name grid (per the brief), linking to
 *  each actor's detail page. Filters combine (AND): gender, Oscar. */
export default function ActorsTab() {
  const [gender, setGender] = useState<Gender | undefined>();
  const [onlyOscar, setOnlyOscar] = useState(false);
  const [sortBy, setSortBy] = useState('popular');
  const [page, setPage] = useState(1);

  const query: ActorQuery = {
    gender,
    hasWonOscar: onlyOscar ? true : undefined,
    // 'az' is the backend's default (name sort) → send no param; others go through
    sortBy: sortBy === 'az' ? undefined : sortBy,
    page,
    pageSize: PAGE_SIZE,
  };
  const q = useActorsPage(query);
  const actors = q.data?.items ?? [];

  const reset = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <FilterDropdown
          ariaLabel="Gender"
          value={gender !== undefined ? String(gender) : ''}
          options={GENDER_OPTIONS}
          onChange={(v) => reset(() => setGender(v === '' ? undefined : (Number(v) as Gender)))}
        />
        <FilterDropdown
          ariaLabel="Oscar"
          value={onlyOscar ? 'oscar' : ''}
          options={OSCAR_OPTIONS}
          onChange={(v) => reset(() => setOnlyOscar(v === 'oscar'))}
        />
        <FilterDropdown
          ariaLabel="Sort"
          neutral
          value={sortBy}
          options={SORT_OPTIONS}
          onChange={(v) => reset(() => setSortBy(v))}
        />
      </div>

      {q.isLoading ? (
        <div className="grid grid-cols-3 gap-5 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              <Skeleton className="aspect-square w-full rounded-full" />
              <Skeleton className="h-3 w-3/4" />
            </div>
          ))}
        </div>
      ) : actors.length === 0 ? (
        <EmptyState title="No actors found" description="Try adjusting the filters." />
      ) : (
        <div className="grid grid-cols-3 gap-5 sm:grid-cols-4 lg:grid-cols-6">
          {actors.map((a) => (
            <motion.div key={a.id} whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 300, damping: 22 }}>
              <Link to={paths.actor(a.id)} className="group flex flex-col items-center text-center">
                <div className="relative aspect-square w-full overflow-hidden rounded-full border border-white/10 bg-noir-200 transition-colors group-hover:border-reel-red/50 group-hover:shadow-glow-sm">
                  {/* initial-letter underlay: always present, shown through when the
                      photo is missing or fails to load (e.g. junk/dead URLs) */}
                  <div className="absolute inset-0 flex items-center justify-center font-display text-3xl font-extrabold text-white/10">
                    {a.fullName.charAt(0)}
                  </div>
                  {a.photoUrl && (
                    <img
                      src={posterUrl(a.photoUrl)}
                      alt=""
                      className="relative h-full w-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  {a.hasWonOscar && (
                    <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-reel-red text-white shadow-glow-sm" title="Oscar winner">
                      <svg width="12" height="12" viewBox="0 0 24 24" className="fill-current"><path d="M18 2H6v2H2v3a4 4 0 004 4 6 6 0 005 5.9V19H8v2h8v-2h-3v-2.1A6 6 0 0018 11a4 4 0 004-4V4h-4V2z" /></svg>
                    </span>
                  )}
                </div>
                <p className="mt-2.5 line-clamp-2 text-sm font-medium text-white/85 group-hover:text-white">{a.fullName}</p>
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      <PaginationBar page={page} totalPages={q.data?.totalPages ?? 1} onPage={setPage} />
    </div>
  );
}
