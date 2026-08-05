import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { TextField, Modal } from '@/components/ui';
import PaginationBar from '@/components/common/PaginationBar';
import EmptyState from '@/components/common/EmptyState';
import { filmsService, categoriesService, countriesService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import type { GetFilmDto, CreateFilmDto, Guid } from '@/types/api';

const PAGE_SIZE = 20;

// The three server-side sorts the Films endpoint supports (single direction each).
const SORTS = [
  { key: 'alphabetical', label: 'Title A–Z' },
  { key: 'newest', label: 'Year ↓' },
  { key: 'imdb', label: 'Rating ↓' },
] as const;
type SortKey = (typeof SORTS)[number]['key'];

function yearOf(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : String(d.getFullYear());
}

/* ============================== List page ============================== */
export default function AdminFilmsPage() {
  const qc = useQueryClient();

  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('newest');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GetFilmDto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GetFilmDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Debounce the search box; reset to page 1 on a new query.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(term.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [term]);

  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['admin-films', search, sortBy, page],
    queryFn: () =>
      filmsService.list({ search: search || undefined, sortBy, page, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  // Reference data for the Create/Edit dropdowns (loaded once, cached).
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: categoriesService.list, staleTime: 5 * 60_000 });
  const { data: countries = [] } = useQuery({ queryKey: ['countries'], queryFn: countriesService.list, staleTime: 5 * 60_000 });

  const deleteMutation = useMutation({
    mutationFn: (id: Guid) => filmsService.remove(id),
    onSuccess: () => {
      toast.success('Film deleted.');
      setConfirmDelete(null);
      setDeleteError(null);
      qc.invalidateQueries({ queryKey: ['admin-films'] });
    },
    onError: (e) => {
      // A restricted-FK delete returns a clean 400 (not auto-toasted) — show it in the modal.
      const msg = extractApiError(e).message ?? 'Could not delete this film.';
      setDeleteError(msg);
    },
  });

  const items = data?.items ?? [];

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(film: GetFilmDto) {
    setEditing(film);
    setFormOpen(true);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Films</h2>
          <p className="mt-1 text-sm text-white/50">Create, edit, and remove films in the catalog.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="shrink-0 rounded-full border border-reel-red/60 bg-reel-red/20 px-4 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30"
        >
          + New Film
        </button>
      </div>

      {/* Toolbar: search + sort */}
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="w-full max-w-xs">
          <TextField
            placeholder="Search by title…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Search films by title"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setSortBy(s.key);
                setPage(1);
              }}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                sortBy === s.key
                  ? 'border-reel-red/50 bg-reel-red/15 text-white'
                  : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white/5" />
      ) : isError ? (
        <EmptyState title="Couldn't load films" description="Please try again in a moment." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No films found"
          description={search ? `No matches for “${search}”.` : 'No films yet — create the first one.'}
        />
      ) : (
        <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Film</th>
                  <th className="px-4 py-3 font-medium">Year</th>
                  <th className="px-4 py-3 font-medium">IMDb</th>
                  <th className="px-4 py-3 font-medium">TMDb</th>
                  <th className="px-4 py-3 font-medium">Genres</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((f) => (
                  <tr key={f.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Thumb url={f.posterUrl} title={f.title} />
                        <span className="font-medium text-white/90 line-clamp-2">{f.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white/60">{yearOf(f.releaseDate)}</td>
                    <td className="px-4 py-3 text-white/60">
                      {f.imdbRating != null ? f.imdbRating.toFixed(1) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {f.tmdbId != null ? (
                        <span className="font-mono text-xs text-white/45">{f.tmdbId}</span>
                      ) : (
                        <span className="text-white/25">—</span>
                      )}
                    </td>
                    <td className="max-w-[240px] px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {f.categoryNames.length === 0 ? (
                          <span className="text-white/25">—</span>
                        ) : (
                          f.categoryNames.slice(0, 3).map((g) => (
                            <span key={g} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-white/60">
                              {g}
                            </span>
                          ))
                        )}
                        {f.categoryNames.length > 3 && (
                          <span className="rounded-full px-1.5 py-0.5 text-[11px] text-white/40">
                            +{f.categoryNames.length - 3}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(f)}
                          className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmDelete(f);
                          }}
                          className="rounded-md border border-reel-red/50 bg-reel-red/10 px-2.5 py-1 text-xs font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <PaginationBar page={data!.page} totalPages={data!.totalPages} onPage={setPage} className="pt-6" />
        </div>
      )}

      {/* Create / Edit */}
      <FilmFormModal
        open={formOpen}
        film={editing}
        categories={categories}
        countries={countries}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          qc.invalidateQueries({ queryKey: ['admin-films'] });
        }}
      />

      {/* Delete confirm */}
      <Modal
        open={!!confirmDelete}
        onClose={() => {
          if (!deleteMutation.isPending) {
            setConfirmDelete(null);
            setDeleteError(null);
          }
        }}
        title="Delete film"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(null);
                setDeleteError(null);
              }}
              disabled={deleteMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => confirmDelete && deleteMutation.mutate(confirmDelete.id)}
              disabled={deleteMutation.isPending}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete film'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Permanently delete <span className="font-semibold text-white">{confirmDelete?.title}</span>? This action is
          irreversible.
        </p>
        {deleteError && (
          <div className="mt-4 rounded-lg border border-reel-red/40 bg-reel-red/10 px-3.5 py-3 text-sm text-reel-red-soft">
            {deleteError}
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ============================== Poster thumb ============================== */
function Thumb({ url, title }: { url?: string | null; title: string }) {
  const src = posterUrl(url, 'w342');
  return src ? (
    <img
      src={src}
      alt=""
      className="h-14 w-10 shrink-0 rounded-md object-cover ring-1 ring-white/10"
      loading="lazy"
    />
  ) : (
    <div className="flex h-14 w-10 shrink-0 items-center justify-center rounded-md bg-white/5 text-[10px] text-white/30 ring-1 ring-white/10">
      {title.charAt(0).toUpperCase()}
    </div>
  );
}

/* ============================== Create/Edit form ============================== */
interface FormState {
  title: string;
  description: string;
  releaseDate: string; // yyyy-MM-dd
  durationMinutes: string;
  imdbRating: string;
  countryId: string;
  categoryIds: Guid[];
  posterUrl: string;
  backdropUrl: string;
  logoUrl: string;
  trailerUrl: string;
  videoUrl: string;
}

const EMPTY: FormState = {
  title: '', description: '', releaseDate: '', durationMinutes: '', imdbRating: '',
  countryId: '', categoryIds: [], posterUrl: '', backdropUrl: '', logoUrl: '', trailerUrl: '', videoUrl: '',
};

function FilmFormModal({
  open,
  film,
  categories,
  countries,
  onClose,
  onSaved,
}: {
  open: boolean;
  film: GetFilmDto | null;
  categories: { id: Guid; name: string }[];
  countries: { id: Guid; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!film;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  // (Re)initialize the form whenever the modal opens or the target film changes.
  useEffect(() => {
    if (!open) return;
    if (film) {
      setForm({
        title: film.title ?? '',
        description: film.description ?? '',
        releaseDate: film.releaseDate ? film.releaseDate.slice(0, 10) : '',
        durationMinutes: String(film.durationMinutes ?? ''),
        imdbRating: film.imdbRating != null ? String(film.imdbRating) : '',
        countryId: film.countryId ?? '',
        categoryIds: [...(film.categoryIds ?? [])],
        posterUrl: film.posterUrl ?? '',
        backdropUrl: film.backdropUrl ?? '',
        logoUrl: film.logoUrl ?? '',
        trailerUrl: film.trailerUrl ?? '',
        videoUrl: film.videoUrl ?? '',
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [open, film]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.name.localeCompare(b.name)),
    [categories],
  );
  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries],
  );

  const mutation = useMutation({
    mutationFn: (dto: CreateFilmDto) =>
      isEdit ? filmsService.update(film!.id, dto) : filmsService.create(dto),
    onSuccess: () => {
      toast.success(isEdit ? 'Film updated.' : 'Film created.');
      onSaved();
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not save the film.'),
  });

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.title.trim()) next.title = 'Title is required.';
    if (!form.releaseDate) next.releaseDate = 'Release date is required.';
    const dur = Number(form.durationMinutes);
    if (!form.durationMinutes || !Number.isFinite(dur) || dur <= 0) next.durationMinutes = 'Enter a duration in minutes.';
    if (form.imdbRating) {
      const r = Number(form.imdbRating);
      if (!Number.isFinite(r) || r < 0 || r > 10) next.imdbRating = 'Rating must be between 0 and 10.';
    }
    if (!form.countryId) next.countryId = 'Country is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!validate()) return;
    const clean = (s: string) => (s.trim() ? s.trim() : null);
    const dto: CreateFilmDto = {
      title: form.title.trim(),
      description: clean(form.description),
      releaseDate: `${form.releaseDate}T00:00:00`,
      durationMinutes: Number(form.durationMinutes),
      imdbRating: form.imdbRating ? Number(form.imdbRating) : null,
      posterUrl: clean(form.posterUrl),
      backdropUrl: clean(form.backdropUrl),
      logoUrl: clean(form.logoUrl),
      trailerUrl: clean(form.trailerUrl),
      videoUrl: clean(form.videoUrl),
      countryId: form.countryId,
      categoryIds: form.categoryIds,
    };
    mutation.mutate(dto);
  }

  function toggleCategory(id: Guid) {
    setForm((f) => ({
      ...f,
      categoryIds: f.categoryIds.includes(id)
        ? f.categoryIds.filter((c) => c !== id)
        : [...f.categoryIds, id],
    }));
  }

  return (
    <Modal
      open={open}
      onClose={() => !mutation.isPending && onClose()}
      title={isEdit ? 'Edit film' : 'New film'}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={mutation.isPending}
            className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create film'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField
          label="Title *"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          error={errors.title}
          placeholder="e.g. Blade Runner 2049"
        />

        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Description</label>
          <textarea
            value={form.description}
            onChange={(e) => set('description', e.target.value)}
            rows={3}
            placeholder="Short synopsis…"
            className="w-full rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <TextField
            label="Release date *"
            type="date"
            value={form.releaseDate}
            onChange={(e) => set('releaseDate', e.target.value)}
            error={errors.releaseDate}
          />
          <TextField
            label="Duration (min) *"
            type="number"
            min={1}
            value={form.durationMinutes}
            onChange={(e) => set('durationMinutes', e.target.value)}
            error={errors.durationMinutes}
            placeholder="142"
          />
          <TextField
            label="IMDb rating"
            type="number"
            min={0}
            max={10}
            step={0.1}
            value={form.imdbRating}
            onChange={(e) => set('imdbRating', e.target.value)}
            error={errors.imdbRating}
            placeholder="0–10"
          />
        </div>

        {/* Country */}
        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Country *</label>
          <select
            value={form.countryId}
            onChange={(e) => set('countryId', e.target.value)}
            className={cn(
              'h-11 w-full rounded-xl border bg-noir-200/60 px-3 text-sm text-white transition-colors focus:outline-none',
              errors.countryId ? 'border-reel-red/70' : 'border-white/10 focus:border-reel-red/60 focus:shadow-glow-sm',
            )}
          >
            <option value="" className="bg-noir-200">Select a country…</option>
            {sortedCountries.map((c) => (
              <option key={c.id} value={c.id} className="bg-noir-200">
                {c.name}
              </option>
            ))}
          </select>
          {errors.countryId && <p className="mt-1.5 text-xs text-reel-red-soft">{errors.countryId}</p>}
        </div>

        {/* Genres multi-select */}
        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">
            Genres <span className="text-white/35">({form.categoryIds.length} selected)</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {sortedCategories.map((c) => {
              const on = form.categoryIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCategory(c.id)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    on
                      ? 'border-reel-red/50 bg-reel-red/15 text-white'
                      : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Media URLs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Poster URL" value={form.posterUrl} onChange={(e) => set('posterUrl', e.target.value)} placeholder="https://…" />
          <TextField label="Backdrop URL" value={form.backdropUrl} onChange={(e) => set('backdropUrl', e.target.value)} placeholder="https://…" />
          <TextField label="Logo URL" value={form.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} placeholder="https://…" />
          <TextField label="Trailer URL" value={form.trailerUrl} onChange={(e) => set('trailerUrl', e.target.value)} placeholder="https://youtube.com/watch?v=…" />
          <TextField label="Video URL" value={form.videoUrl} onChange={(e) => set('videoUrl', e.target.value)} placeholder="https://…" />
        </div>
      </div>
    </Modal>
  );
}
