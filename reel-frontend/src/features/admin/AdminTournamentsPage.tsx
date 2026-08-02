import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShinyButton, TextField, Modal } from '@/components/ui';
import EmptyState from '@/components/common/EmptyState';
import { tournamentsService, duelsService, searchService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { posterUrl } from '@/utils/tmdb';
import FilterDropdown, { type DropdownOption } from '@/features/discover/FilterDropdown';
import type { GetDuelDto, FilmSearchItemDto, GetTournamentDto, Guid } from '@/types/api';

/* ------------------------------- Film picker ------------------------------- */

function FilmPicker({
  open,
  title,
  onPick,
  onClose,
}: {
  open: boolean;
  title: string;
  onPick: (film: FilmSearchItemDto) => void;
  onClose: () => void;
}) {
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(term.trim()), 250);
    return () => clearTimeout(t);
  }, [term]);

  useEffect(() => {
    if (!open) {
      setTerm('');
      setDebounced('');
    }
  }, [open]);

  const { data, isFetching } = useQuery({
    queryKey: ['admin-film-search', debounced],
    queryFn: () => searchService.byType<FilmSearchItemDto>(debounced, 'Film', 1, 15),
    enabled: open && debounced.length >= 2,
    staleTime: 30_000,
  });

  const results = data?.items ?? [];

  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <div className="space-y-4">
        <TextField
          label="Search films"
          placeholder="Type at least 2 characters…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          autoFocus
        />
        <p className="-mt-1 text-xs text-white/40">
          Pick a new film to replace this slot — or pick a film already in the bracket to swap their positions.
        </p>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {debounced.length < 2 ? (
            <p className="py-6 text-center text-sm text-white/40">Start typing to find a film.</p>
          ) : isFetching && results.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">Searching…</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-sm text-white/40">No films match “{debounced}”.</p>
          ) : (
            results.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => onPick(f)}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/5"
              >
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-noir-300">
                  {f.posterUrl && (
                    <img src={posterUrl(f.posterUrl, 'w342')} alt="" className="h-full w-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-white/90">{f.title}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}

/* -------------------------------- Matchup row ------------------------------ */

function FilmSide({
  title,
  votes,
  locked,
  onReplace,
}: {
  title: string;
  votes: number;
  locked: boolean;
  onReplace: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border border-white/10 bg-noir-200/60 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white/90" title={title}>{title}</p>
        <p className="text-xs text-white/40">{votes} vote{votes === 1 ? '' : 's'}</p>
      </div>
      {!locked && (
        <button
          type="button"
          onClick={onReplace}
          className="shrink-0 rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-reel-red/50 hover:text-white"
        >
          Replace
        </button>
      )}
    </div>
  );
}

function MatchupRow({ duel, onReplace }: { duel: GetDuelDto; onReplace: (side: 'A' | 'B') => void }) {
  const locked = duel.winnerFilmId != null || duel.filmAVotes + duel.filmBVotes > 0;

  return (
    <div className="rounded-xl border border-white/10 bg-noir-100/50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-xs uppercase tracking-wider text-white/40">Match {duel.positionInRound}</span>
        {locked && (
          <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-white/45">Locked — voting started</span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <FilmSide title={duel.filmATitle} votes={duel.filmAVotes} locked={locked} onReplace={() => onReplace('A')} />
        <span className="shrink-0 font-mono text-xs font-bold text-reel-red">VS</span>
        <FilmSide title={duel.filmBTitle} votes={duel.filmBVotes} locked={locked} onReplace={() => onReplace('B')} />
      </div>
    </div>
  );
}

/* ---------------------------------- Page ----------------------------------- */

export default function AdminTournamentsPage() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<Guid | null>(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picker, setPicker] = useState<{ duelId: Guid; side: 'A' | 'B' } | null>(null);

  const tournamentsQuery = useQuery({
    queryKey: ['tournaments'],
    queryFn: () => tournamentsService.list(),
  });

  // Default the selection to the newest tournament once the list loads.
  const newest = useMemo(() => {
    const list = tournamentsQuery.data ?? [];
    return [...list].sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate))[0] ?? null;
  }, [tournamentsQuery.data]);

  useEffect(() => {
    if (!selectedId && newest) setSelectedId(newest.id);
  }, [newest, selectedId]);

  const selected: GetTournamentDto | undefined = (tournamentsQuery.data ?? []).find((t) => t.id === selectedId);

  const duelsQuery = useQuery({
    queryKey: ['duels', selectedId],
    queryFn: () => duelsService.byTournament(selectedId!),
    enabled: !!selectedId,
  });

  const round1 = useMemo(
    () => (duelsQuery.data ?? []).filter((d) => d.roundNumber === 1).sort((a, b) => a.positionInRound - b.positionInRound),
    [duelsQuery.data],
  );

  const startMutation = useMutation({
    mutationFn: () => tournamentsService.start(),
    onSuccess: (created) => {
      toast.success(`Started “${created.name}”.`);
      setConfirmStart(false);
      qc.invalidateQueries({ queryKey: ['tournaments'] });
      setSelectedId(created.id);
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not start tournament.'),
  });

  // A tournament is "active" (and thus cancellable) while it has no winner and its
  // voting window hasn't ended — mirrors the backend's StartDate <= now <= EndDate check.
  const now = Date.now();
  const selectedIsActive =
    !!selected && !selected.winnerFilmId && +new Date(selected.startDate) <= now && +new Date(selected.endDate) >= now;

  // All tournaments (newest first) as dropdown options, each tagged with its status
  // so the admin can pick any past/ended bracket, not just the active one.
  const tournamentOptions: DropdownOption[] = useMemo(() => {
    const nowMs = Date.now();
    return [...(tournamentsQuery.data ?? [])]
      .sort((a, b) => +new Date(b.startDate) - +new Date(a.startDate))
      .map((t) => {
        const isActive = !t.winnerFilmId && +new Date(t.startDate) <= nowMs && +new Date(t.endDate) >= nowMs;
        const suffix = t.winnerFilmId ? ' · Winner' : isActive ? ' · Active' : ' · Ended';
        return { value: t.id, label: `${t.name}${suffix}` };
      });
  }, [tournamentsQuery.data]);

  const cancelMutation = useMutation({
    mutationFn: (id: Guid) => tournamentsService.cancel(id),
    onSuccess: () => {
      toast.success('Tournament ended.');
      setConfirmCancel(false);
      qc.invalidateQueries({ queryKey: ['tournaments'] });
      qc.invalidateQueries({ queryKey: ['duels'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not cancel tournament.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: Guid) => tournamentsService.remove(id),
    onSuccess: () => {
      toast.success('Tournament deleted.');
      setConfirmDelete(false);
      setSelectedId(null); // fall back to the newest remaining tournament
      qc.invalidateQueries({ queryKey: ['tournaments'] });
      qc.invalidateQueries({ queryKey: ['duels'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete tournament.'),
  });

  const replaceMutation = useMutation({
    mutationFn: ({ duelId, side, filmId }: { duelId: Guid; side: 'A' | 'B'; filmId: Guid }) =>
      duelsService.updateMatchup(duelId, side === 'A' ? { filmAId: filmId } : { filmBId: filmId }),
    onSuccess: () => {
      toast.success('Matchup updated.');
      setPicker(null);
      qc.invalidateQueries({ queryKey: ['duels', selectedId] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not update matchup.'),
  });

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Tournaments</h2>
          <p className="mt-1 text-sm text-white/50">
            Start a new bracket and fine-tune Round 1. Later rounds advance automatically.
          </p>
        </div>
        <ShinyButton onClick={() => setConfirmStart(true)} disabled={startMutation.isPending}>
          {startMutation.isPending ? 'Starting…' : 'Start New Tournament'}
        </ShinyButton>
      </div>

      {/* Tournament selector — pick any past/active tournament to view */}
      {tournamentOptions.length > 0 && (
        <div className="mb-6 flex items-center gap-3">
          <span className="text-sm text-white/50">Viewing</span>
          <FilterDropdown
            ariaLabel="Select tournament"
            value={selectedId ?? ''}
            options={tournamentOptions}
            onChange={(v) => setSelectedId(v as Guid)}
            neutral
          />
        </div>
      )}

      {/* Round 1 editor */}
      {tournamentsQuery.isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-white/5" />
      ) : !selected ? (
        <EmptyState
          title="No tournaments yet"
          description="Click “Start New Tournament” to auto-build a bracket from the top-rated films."
        />
      ) : (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-white/50">
              <span className="font-semibold text-white/80">{selected.name}</span>
              <span>{selected.totalFilms} films</span>
              <span>{round1.length} Round 1 matchups</span>
              {selected.winnerFilmId && selected.winnerFilmTitle && (
                <span className="text-reel-red">Winner: {selected.winnerFilmTitle}</span>
              )}
            </div>
            {selectedIsActive ? (
              <button
                type="button"
                onClick={() => setConfirmCancel(true)}
                disabled={cancelMutation.isPending}
                className="ml-auto rounded-full border border-reel-red/50 bg-reel-red/10 px-4 py-1.5 text-xs font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20 disabled:opacity-50"
              >
                {cancelMutation.isPending ? 'Ending…' : 'Cancel Tournament'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                disabled={deleteMutation.isPending}
                className="ml-auto rounded-full border border-reel-red/50 bg-reel-red/10 px-4 py-1.5 text-xs font-semibold text-reel-red-soft transition-colors hover:bg-reel-red/20 disabled:opacity-50"
              >
                {deleteMutation.isPending ? 'Deleting…' : 'Delete Tournament'}
              </button>
            )}
          </div>

          {duelsQuery.isLoading ? (
            <div className="h-40 animate-pulse rounded-xl bg-white/5" />
          ) : round1.length === 0 ? (
            <EmptyState title="No Round 1 matchups" description="This tournament has no Round 1 duels." />
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {round1.map((d) => (
                <MatchupRow key={d.id} duel={d} onReplace={(side) => setPicker({ duelId: d.id, side })} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Confirm start */}
      <Modal
        open={confirmStart}
        onClose={() => !startMutation.isPending && setConfirmStart(false)}
        title="Start new tournament"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmStart(false)}
              disabled={startMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <ShinyButton onClick={() => startMutation.mutate()} disabled={startMutation.isPending}>
              {startMutation.isPending ? 'Starting…' : 'Start Tournament'}
            </ShinyButton>
          </>
        }
      >
        <p className="text-sm text-white/70">
          This picks the <span className="font-semibold text-white">top 64 films by IMDb rating</span>, shuffles them
          into Round 1 matchups, and opens voting. You can swap films in any matchup until it receives its first vote.
        </p>
      </Modal>

      {/* Confirm cancel */}
      <Modal
        open={confirmCancel}
        onClose={() => !cancelMutation.isPending && setConfirmCancel(false)}
        title="Cancel tournament"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              disabled={cancelMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Keep Running
            </button>
            <button
              type="button"
              onClick={() => selectedId && cancelMutation.mutate(selectedId)}
              disabled={cancelMutation.isPending || !selectedId}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {cancelMutation.isPending ? 'Ending…' : 'End Tournament'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          This will end the current tournament — continue? Any unresolved matchups are abandoned, and you’ll be able to
          start a new tournament.
        </p>
      </Modal>

      {/* Confirm delete */}
      <Modal
        open={confirmDelete}
        onClose={() => !deleteMutation.isPending && setConfirmDelete(false)}
        title="Delete tournament"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              disabled={deleteMutation.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => selectedId && deleteMutation.mutate(selectedId)}
              disabled={deleteMutation.isPending || !selectedId}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete Permanently'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          This <span className="font-semibold text-reel-red-soft">permanently deletes</span>{' '}
          <span className="font-semibold text-white">{selected?.name}</span> and all of its matchups and votes. This
          can’t be undone.
        </p>
      </Modal>

      {/* Replace film */}
      <FilmPicker
        open={!!picker}
        title={picker ? `Replace Film ${picker.side}` : ''}
        onClose={() => setPicker(null)}
        onPick={(film) => {
          if (picker) replaceMutation.mutate({ duelId: picker.duelId, side: picker.side, filmId: film.id });
        }}
      />
    </div>
  );
}
