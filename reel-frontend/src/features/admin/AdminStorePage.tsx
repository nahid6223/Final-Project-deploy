import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TextField, Modal } from '@/components/ui';
import EmptyState from '@/components/common/EmptyState';
import { storeService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import { StoreItemType, StoreItemTypeLabel, Rarity, RarityLabel } from '@/types/enums';
import type { GetStoreItemDto, CreateStoreItemDto, UpdateStoreItemDto, Guid } from '@/types/api';

/** Pill styling per rarity tier — mirrors the public Store card rarity pills. */
const RARITY_PILL: Record<Rarity, string> = {
  [Rarity.Common]: 'border-white/15 bg-white/5 text-white/55',
  [Rarity.Rare]: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  [Rarity.Epic]: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200',
  [Rarity.Legendary]: 'border-amber-300/40 bg-amber-300/10 text-amber-200',
};

const TYPE_FILTERS = [
  { key: '', label: 'All' },
  ...Object.values(StoreItemType)
    .filter((v): v is StoreItemType => typeof v === 'number')
    .map((t) => ({ key: String(t), label: StoreItemTypeLabel[t] })),
] as const;

function fmtDate(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Human window: "Always", "From …", "Until …", or "… – …". */
function windowLabel(from?: string | null, until?: string | null): string {
  if (!from && !until) return 'Always';
  if (from && until) return `${fmtDate(from)} – ${fmtDate(until)}`;
  if (from) return `From ${fmtDate(from)}`;
  return `Until ${fmtDate(until)}`;
}

/** Live/Scheduled/Expired status for a seasonal item (relative to now). */
function windowState(from?: string | null, until?: string | null): { label: string; cls: string } | null {
  if (!from && !until) return null;
  const now = Date.now();
  if (from && new Date(from).getTime() > now)
    return { label: 'Scheduled', cls: 'border-amber-300/40 bg-amber-300/10 text-amber-200' };
  if (until && new Date(until).getTime() < now)
    return { label: 'Expired', cls: 'border-white/15 bg-white/5 text-white/45' };
  return { label: 'Live', cls: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' };
}

/* ============================== List page ============================== */
export default function AdminStorePage() {
  const qc = useQueryClient();

  const [typeFilter, setTypeFilter] = useState<string>('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GetStoreItemDto | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<GetStoreItemDto | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-store-items'],
    queryFn: () => storeService.listAll(),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: Guid) => storeService.remove(id),
    onSuccess: () => {
      toast.success('Item deleted.');
      setConfirmDelete(null);
      setDeleteError(null);
      qc.invalidateQueries({ queryKey: ['admin-store-items'] });
      qc.invalidateQueries({ queryKey: ['store-items'] });
    },
    onError: (e) => setDeleteError(extractApiError(e).message ?? 'Could not delete this item.'),
  });

  const items = useMemo(() => {
    const all = data ?? [];
    const filtered = typeFilter === '' ? all : all.filter((i) => i.type === Number(typeFilter));
    return [...filtered].sort((a, b) => a.type - b.type || a.name.localeCompare(b.name));
  }, [data, typeFilter]);

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Store Items</h2>
          <p className="mt-1 text-sm text-white/50">Create, edit, and remove store cosmetics — including seasonal, time-limited items.</p>
        </div>
        <button
          type="button"
          onClick={() => { setEditing(null); setFormOpen(true); }}
          className="shrink-0 rounded-full border border-reel-red/60 bg-reel-red/20 px-4 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30"
        >
          + New Item
        </button>
      </div>

      {/* Type filter */}
      <div className="mb-5 flex flex-wrap items-center gap-1.5">
        {TYPE_FILTERS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTypeFilter(t.key)}
            className={cn(
              'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
              typeFilter === t.key
                ? 'border-reel-red/50 bg-reel-red/15 text-white'
                : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-xl bg-white/5" />
      ) : isError ? (
        <EmptyState title="Couldn't load store items" description="Please try again in a moment." />
      ) : items.length === 0 ? (
        <EmptyState title="No store items" description="Create the first item to get started." />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-white/40">
              <tr>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Rarity</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Availability</th>
                <th className="px-4 py-3 text-center font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {items.map((it) => {
                const wState = windowState(it.availableFrom, it.availableUntil);
                return (
                  <tr key={it.id} className="transition-colors hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <span className="block font-medium text-white/90 line-clamp-1">{it.name}</span>
                      {it.isSubscriptionExclusive && (
                        <span className="text-[11px] text-violet-300/80">Subscription-exclusive</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-white/60">{StoreItemTypeLabel[it.type]}</td>
                    <td className="px-4 py-3">
                      <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', RARITY_PILL[it.rarity])}>
                        {RarityLabel[it.rarity]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-white/60">{it.price.toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-white/60">{windowLabel(it.availableFrom, it.availableUntil)}</span>
                        {wState && (
                          <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide', wState.cls)}>
                            {wState.label}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      {it.isActive ? (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">Active</span>
                      ) : (
                        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-white/45">Inactive</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => { setEditing(it); setFormOpen(true); }}
                          className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => { setDeleteError(null); setConfirmDelete(it); }}
                          className="rounded-md border border-reel-red/50 bg-reel-red/10 px-2.5 py-1 text-xs font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <StoreItemFormModal
        open={formOpen}
        item={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          qc.invalidateQueries({ queryKey: ['admin-store-items'] });
          qc.invalidateQueries({ queryKey: ['store-items'] });
        }}
      />

      <Modal
        open={!!confirmDelete}
        onClose={() => { if (!deleteMutation.isPending) { setConfirmDelete(null); setDeleteError(null); } }}
        title="Delete item"
        footer={
          <>
            <button
              type="button"
              onClick={() => { setConfirmDelete(null); setDeleteError(null); }}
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
              {deleteMutation.isPending ? 'Deleting…' : 'Delete item'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Permanently delete <span className="font-semibold text-white">{confirmDelete?.name}</span>? Users who already
          own it keep it; it just leaves the store. This action is irreversible.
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

/* ============================== Create/Edit form ============================== */
interface FormState {
  name: string;
  rarity: string; // Rarity as string
  iconUrl: string;
  price: string;
  type: string; // StoreItemType as string
  isActive: boolean;
  availableFrom: string; // yyyy-MM-dd
  availableUntil: string; // yyyy-MM-dd
}

const EMPTY: FormState = {
  name: '', rarity: String(Rarity.Common), iconUrl: '', price: '', type: String(StoreItemType.ProfileFrame),
  isActive: true, availableFrom: '', availableUntil: '',
};

function StoreItemFormModal({
  open,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  item: GetStoreItemDto | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!item;
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  useEffect(() => {
    if (!open) return;
    if (item) {
      setForm({
        name: item.name ?? '',
        rarity: String(item.rarity),
        iconUrl: item.iconUrl ?? '',
        price: String(item.price),
        type: String(item.type),
        isActive: item.isActive,
        availableFrom: item.availableFrom ? item.availableFrom.slice(0, 10) : '',
        availableUntil: item.availableUntil ? item.availableUntil.slice(0, 10) : '',
      });
    } else {
      setForm(EMPTY);
    }
    setErrors({});
  }, [open, item]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: (payload: { create?: CreateStoreItemDto; update?: UpdateStoreItemDto }) =>
      payload.update && item ? storeService.update(item.id, payload.update) : storeService.create(payload.create!),
    onSuccess: () => {
      toast.success(isEdit ? 'Item updated.' : 'Item created.');
      onSaved();
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not save the item.'),
  });

  function validate(): boolean {
    const next: Partial<Record<keyof FormState, string>> = {};
    if (!form.name.trim()) next.name = 'Name is required.';
    const priceNum = Number(form.price);
    if (form.price === '' || Number.isNaN(priceNum) || priceNum < 0) next.price = 'Enter a valid price (0 or more).';
    if (form.availableFrom && form.availableUntil && form.availableUntil < form.availableFrom)
      next.availableUntil = 'End date cannot be before the start date.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!validate()) return;
    const clean = (s: string) => (s.trim() ? s.trim() : null);
    // A date is only a lower/upper bound; both blank = always available. Naive datetimes are
    // compared against the server's UtcNow. "Until" spans the whole selected day.
    const fromIso = form.availableFrom ? `${form.availableFrom}T00:00:00` : null;
    const untilIso = form.availableUntil ? `${form.availableUntil}T23:59:59` : null;
    const isLimited = !!(fromIso || untilIso);

    if (isEdit) {
      // Description is intentionally omitted — it's no longer editable here, so the backend's
      // partial update leaves any existing value untouched (never sent = never overwritten).
      const update: UpdateStoreItemDto = {
        name: form.name.trim(),
        iconUrl: clean(form.iconUrl),
        price: Number(form.price),
        rarity: Number(form.rarity) as Rarity,
        isActive: form.isActive,
        isLimited,
        availableFrom: fromIso,
        availableUntil: untilIso,
      };
      mutation.mutate({ update });
    } else {
      const create: CreateStoreItemDto = {
        name: form.name.trim(),
        iconUrl: clean(form.iconUrl),
        price: Number(form.price),
        type: Number(form.type) as StoreItemType,
        rarity: Number(form.rarity) as Rarity,
        isLimited,
        availableFrom: fromIso,
        availableUntil: untilIso,
      };
      mutation.mutate({ create });
    }
  }

  const busy = mutation.isPending;

  return (
    <Modal
      open={open}
      onClose={() => !busy && onClose()}
      title={isEdit ? 'Edit item' : 'New item'}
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
            disabled={busy}
            className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create item'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField
          label="Name *"
          value={form.name}
          onChange={(e) => set('name', e.target.value)}
          error={errors.name}
          placeholder="e.g. Pumpkin Frame"
        />

        <div>
          <label className="mb-1.5 block text-[13px] font-medium text-white/70">Rarity *</label>
          <select
            value={form.rarity}
            onChange={(e) => set('rarity', e.target.value)}
            className="h-11 w-full rounded-xl border border-white/10 bg-noir-200/60 px-3 text-sm text-white transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none"
          >
            {Object.values(Rarity)
              .filter((v): v is Rarity => typeof v === 'number')
              .map((r) => (
                <option key={r} value={String(r)} className="bg-noir-200">{RarityLabel[r]}</option>
              ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Type — immutable after creation (backend update has no Type field). */}
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-white/70">Type {isEdit ? '' : '*'}</label>
            <select
              value={form.type}
              onChange={(e) => set('type', e.target.value)}
              disabled={isEdit}
              className={cn(
                'h-11 w-full rounded-xl border border-white/10 bg-noir-200/60 px-3 text-sm text-white transition-colors focus:border-reel-red/60 focus:shadow-glow-sm focus:outline-none',
                isEdit && 'cursor-not-allowed opacity-60',
              )}
            >
              {Object.values(StoreItemType)
                .filter((v): v is StoreItemType => typeof v === 'number')
                .map((t) => (
                  <option key={t} value={String(t)} className="bg-noir-200">{StoreItemTypeLabel[t]}</option>
                ))}
            </select>
          </div>

          <TextField
            label="Price (tokens) *"
            type="number"
            value={form.price}
            onChange={(e) => set('price', e.target.value)}
            error={errors.price}
            placeholder="e.g. 300"
          />
        </div>

        <TextField
          label="Icon URL / emoji glyph"
          value={form.iconUrl}
          onChange={(e) => set('iconUrl', e.target.value)}
          placeholder="https://… or an emoji like 🎃"
        />

        {/* Seasonal availability window — both blank = always available. */}
        <div className="rounded-xl border border-white/10 bg-white/[0.02] p-4">
          <p className="mb-3 text-[13px] font-medium text-white/70">Seasonal availability</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Available from"
              type="date"
              value={form.availableFrom}
              onChange={(e) => set('availableFrom', e.target.value)}
            />
            <TextField
              label="Available until"
              type="date"
              value={form.availableUntil}
              onChange={(e) => set('availableUntil', e.target.value)}
              error={errors.availableUntil}
            />
          </div>
          <p className="mt-2 text-xs text-white/40">Leave both blank for an always-available item.</p>
        </div>

        {isEdit && (
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set('isActive', e.target.checked)}
              className="h-4 w-4 accent-reel-red"
            />
            <span className="text-sm text-white/80">Active (visible in the store)</span>
          </label>
        )}
      </div>
    </Modal>
  );
}
