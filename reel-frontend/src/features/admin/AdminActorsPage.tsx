import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { TextField, Modal } from '@/components/ui';
import PaginationBar from '@/components/common/PaginationBar';
import EmptyState from '@/components/common/EmptyState';
import { actorsService, countriesService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { posterUrl } from '@/utils/tmdb';
import { cn } from '@/utils/cn';
import { Gender, GenderLabel } from '@/types/enums';
import type { ActorListItemDto, CreateActorDto, ActorQuery, Guid } from '@/types/api';

const PAGE_SIZE = 20;

// Sort options mirror the Actor discover tab (server-side, single direction each).
// 'az' is the backend default (name sort) → sent as no param.
const SORTS = [
  { key: 'popular', label: 'Popular' },
  { key: 'az', label: 'A–Z' },
  { key: 'youngest', label: 'Youngest' },
  { key: 'oldest', label: 'Oldest' },
] as const;
type SortKey = (typeof SORTS)[number]['key'];

const GENDER_FILTERS = [
  { key: '', label: 'All' },
  { key: String(Gender.Male), label: 'Male' },
  { key: String(Gender.Female), label: 'Female' },
] as const;

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/* ============================== List page ============================== */
export default function AdminActorsPage() {
  const qc = useQueryClient();

  const [term, setTerm] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [gender, setGender] = useState<string>('');
  const [onlyOscar, setOnlyOscar] = useState(false);
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ActorListItemDto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ActorListItemDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Debounce the search box; reset to page 1 on a new query.
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(term.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [term]);

  const query: ActorQuery = {
    search: search || undefined,
    sortBy: sortBy === 'az' ? undefined : sortBy,
    gender: gender === '' ? undefined : (Number(gender) as Gender),
    hasWonOscar: onlyOscar ? true : undefined,
    page,
    pageSize: PAGE_SIZE,
  };

  const { data, isLoading, isError, isPlaceholderData } = useQuery({
    queryKey: ['admin-actors', query],
    queryFn: () => actorsService.list(query),
    placeholderData: keepPreviousData,
  });

  const { data: countries = [] } = useQuery({
    queryKey: ['countries'],
    queryFn: countriesService.list,
    staleTime: 5 * 60_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: Guid) => actorsService.remove(id),
    onSuccess: () => {
      toast.success('Actor deleted.');
      setConfirmDelete(null);
      setDeleteError(null);
      qc.invalidateQueries({ queryKey: ['admin-actors'] });
    },
    onError: (e) => {
      // A restricted-FK delete (actor still in a cast) returns a clean 400 — show it inline.
      const msg = extractApiError(e).message ?? 'Could not delete this actor.';
      setDeleteError(msg);
    },
  });

  const items = data?.items ?? [];

  const resetPage = () => setPage(1);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(actor: ActorListItemDto) {
    setEditing(actor);
    setFormOpen(true);
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Actors</h2>
          <p className="mt-1 text-sm text-white/50">Create, edit, and remove actors in the catalog.</p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="shrink-0 rounded-full border border-reel-red/60 bg-reel-red/20 px-4 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30"
        >
          + New Actor
        </button>
      </div>

      {/* Toolbar: search + filters + sort */}
      <div className="mb-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full max-w-xs">
            <TextField
              placeholder="Search by name…"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              aria-label="Search actors by name"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {SORTS.map((s) => (
              <PillButton key={s.key} active={sortBy === s.key} onClick={() => { setSortBy(s.key); resetPage(); }}>
                {s.label}
              </PillButton>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <FilterGroup label="Gender">
            {GENDER_FILTERS.map((g) => (
              <PillButton key={g.key} small active={gender === g.key} onClick={() => { setGender(g.key); resetPage(); }}>
                {g.label}
              </PillButton>
            ))}
          </FilterGroup>
          <FilterGroup label="Oscar">
            <PillButton small active={onlyOscar} onClick={() => { setOnlyOscar((v) => !v); resetPage(); }}>
              Winners only
            </PillButton>
          </FilterGroup>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white/5" />
      ) : isError ? (
        <EmptyState title="Couldn't load actors" description="Please try again in a moment." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No actors found"
          description={search ? `No matches for “${search}”.` : 'No actors match these filters.'}
        />
      ) : (
        <div className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-white/40">
                <tr>
                  <th className="px-4 py-3 font-medium">Actor</th>
                  <th className="px-4 py-3 font-medium">Born</th>
                  <th className="px-4 py-3 font-medium">Country</th>
                  <th className="px-4 py-3 font-medium">Gender</th>
                  <th className="px-4 py-3 text-center font-medium">Oscar</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {items.map((a) => (
                  <tr key={a.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Thumb url={a.photoUrl} name={a.fullName} />
                        <div className="min-w-0">
                          <span className="block font-medium text-white/90 line-clamp-1">{a.fullName}</span>
                          {a.dateOfDeath && (
                            <span className="text-[11px] text-white/35">d. {fmtDate(a.dateOfDeath)}</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-white/60">{fmtDate(a.dateOfBirth)}</td>
                    <td className="px-4 py-3 text-white/60">{a.countryName || '—'}</td>
                    <td className="px-4 py-3 text-white/60">
                      {a.gender != null ? GenderLabel[a.gender] : '—'}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {a.hasWonOscar ? (
                        <span
                          title="Oscar winner"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-reel-red text-white shadow-glow-sm"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" className="fill-current"><path d="M18 2H6v2H2v3a4 4 0 004 4 6 6 0 005 5.9V19H8v2h8v-2h-3v-2.1A6 6 0 0018 11a4 4 0 004-4V4h-4V2z" /></svg>
                        </span>
                      ) : (
                        <span className="text-white/25">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmDelete(a);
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
      <ActorFormModal
        open={formOpen}
        actorId={editing?.id ?? null}
        countries={countries}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          qc.invalidateQueries({ queryKey: ['admin-actors'] });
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
        title="Delete actor"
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
              {deleteMutation.isPending ? 'Deleting…' : 'Delete actor'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Permanently delete <span className="font-semibold text-white">{confirmDelete?.fullName}</span>? This action is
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

/* ============================== Small UI bits ============================== */
function PillButton({
  active,
  small,
  onClick,
  children,
}: {
  active?: boolean;
  small?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border font-medium transition-colors',
        small ? 'px-3 py-1 text-xs' : 'px-3 py-1.5 text-xs',
        active
          ? 'border-reel-red/50 bg-reel-red/15 text-white'
          : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
      )}
    >
      {children}
    </button>
  );
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] uppercase tracking-wider text-white/35">{label}</span>
      {children}
    </div>
  );
}

/* ============================== Actor thumb ============================== */
function Thumb({ url, name }: { url?: string | null; name: string }) {
  const src = posterUrl(url, 'w342');
  return (
    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full bg-noir-200 ring-1 ring-white/10">
      <div className="absolute inset-0 flex items-center justify-center font-display text-lg font-extrabold text-white/15">
        {name.charAt(0).toUpperCase()}
      </div>
      {src && (
        <img
          src={src}
          alt=""
          className="relative h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = 'none'; }}
        />
      )}
    </div>
  );
}

/* ============================== Create/Edit form ============================== */
interface FormState {
  fullName: string;
  photoUrl: string;
  bio: string;
  dateOfBirth: string; // yyyy-MM-dd
  dateOfDeath: string; // yyyy-MM-dd
  countryName: string;
  gender: string; // '' | '0' | '1'
  hasWonOscar: boolean;
}

const EMPTY: FormState = {
  fullName: '', photoUrl: '', bio: '', dateOfBirth: '', dateOfDeath: '',
  countryName: '', gender: '', hasWonOscar: false,
};

function ActorFormModal({
  open,
  actorId,
  countries,
  onClose,
  onSaved,
}: {
  open: boolean;
  actorId: Guid | null;
  countries: { id: Guid; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!actorId;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  // Fetch the full actor when editing (the list row lacks bio); enabled only while open.
  const { data: actor, isLoading: loadingActor } = useQuery({
    queryKey: ['actor', actorId],
    queryFn: () => actorsService.get(actorId!),
    enabled: open && isEdit,
  });

  // (Re)initialize the form when the modal opens / the loaded actor changes.
  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      if (!actor) return; // wait for the fetch
      setForm({
        fullName: actor.fullName ?? '',
        photoUrl: actor.photoUrl ?? '',
        bio: actor.bio ?? '',
        dateOfBirth: actor.dateOfBirth ? actor.dateOfBirth.slice(0, 10) : '',
        dateOfDeath: actor.dateOfDeath ? actor.dateOfDeath.slice(0, 10) : '',
        countryName: actor.countryName ?? '',
        gender: actor.gender != null ? String(actor.gender) : '',
        hasWonOscar: actor.hasWonOscar,
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [open, isEdit, actor]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const sortedCountries = useMemo(
    () => [...countries].sort((a, b) => a.name.localeCompare(b.name)),
    [countries],
  );

  const mutation = useMutation({
    mutationFn: (dto: CreateActorDto) =>
      isEdit ? actorsService.update(actorId!, dto) : actorsService.create(dto),
    onSuccess: () => {
      toast.success(isEdit ? 'Actor updated.' : 'Actor created.');
      onSaved();
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not save the actor.'),
  });

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.fullName.trim()) next.fullName = 'Name is required.';
    if (form.gender === '') next.gender = 'Gender is required.';
    if (form.dateOfBirth && form.dateOfDeath && form.dateOfDeath < form.dateOfBirth)
      next.dateOfDeath = 'Date of death cannot be before date of birth.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!validate()) return;
    const clean = (s: string) => (s.trim() ? s.trim() : null);
    const dto: CreateActorDto = {
      fullName: form.fullName.trim(),
      photoUrl: clean(form.photoUrl),
      bio: clean(form.bio),
      dateOfBirth: form.dateOfBirth ? `${form.dateOfBirth}T00:00:00` : null,
      dateOfDeath: form.dateOfDeath ? `${form.dateOfDeath}T00:00:00` : null,
      countryName: form.countryName ? form.countryName : null,
      gender: Number(form.gender) as Gender,
      hasWonOscar: form.hasWonOscar,
    };
    mutation.mutate(dto);
  }

  const busy = mutation.isPending;
  const showLoading = isEdit && loadingActor && !actor;

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title={isEdit ? 'Edit actor' : 'New actor'}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy || showLoading}
            className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create actor'}
          </button>
        </>
      }
    >
      {showLoading ? (
        <div className="h-72 animate-pulse rounded-xl bg-white/5" />
      ) : (
        <div className="space-y-4">
          <TextField
            label="Full name *"
            value={form.fullName}
            onChange={(e) => set('fullName', e.target.value)}
            error={errors.fullName}
            placeholder="e.g. Cillian Murphy"
          />

          <TextField
            label="Profile image URL"
            value={form.photoUrl}
            onChange={(e) => set('photoUrl', e.target.value)}
            placeholder="https://…"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Date of birth"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => set('dateOfBirth', e.target.value)}
            />
            <TextField
              label="Date of death"
              type="date"
              value={form.dateOfDeath}
              onChange={(e) => set('dateOfDeath', e.target.value)}
              error={errors.dateOfDeath}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Country (stored as name on the actor) */}
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-white/70">Country</label>
              <select
                value={form.countryName}
                onChange={(e) => set('countryName', e.target.value)}
                className="h-11 w-full rounded-xl border border-white/10 bg-noir-200/60 px-3 text-sm text-white transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
              >
                <option value="" className="bg-noir-200">No country</option>
                {sortedCountries.map((c) => (
                  <option key={c.id} value={c.name} className="bg-noir-200">
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Gender */}
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-white/70">Gender *</label>
              <select
                value={form.gender}
                onChange={(e) => set('gender', e.target.value)}
                className={cn(
                  'h-11 w-full rounded-xl border bg-noir-200/60 px-3 text-sm text-white transition-colors focus:outline-none',
                  errors.gender ? 'border-reel-red/70' : 'border-white/10 focus:border-reel-red/60 focus:shadow-glow-sm',
                )}
              >
                <option value="" className="bg-noir-200">Select…</option>
                <option value={String(Gender.Male)} className="bg-noir-200">{GenderLabel[Gender.Male]}</option>
                <option value={String(Gender.Female)} className="bg-noir-200">{GenderLabel[Gender.Female]}</option>
              </select>
              {errors.gender && <p className="mt-1.5 text-xs text-reel-red-soft">{errors.gender}</p>}
            </div>
          </div>

          {/* Biography */}
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-white/70">Biography</label>
            <textarea
              value={form.bio}
              onChange={(e) => set('bio', e.target.value)}
              rows={4}
              placeholder="Short biography…"
              className="w-full rounded-xl border border-white/10 bg-noir-200/60 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
            />
          </div>

          {/* Oscar */}
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.hasWonOscar}
              onChange={(e) => set('hasWonOscar', e.target.checked)}
              className="h-4 w-4 accent-reel-red"
            />
            <span className="text-sm text-white/80">Has won an Oscar</span>
          </label>
        </div>
      )}
    </Modal>
  );
}
