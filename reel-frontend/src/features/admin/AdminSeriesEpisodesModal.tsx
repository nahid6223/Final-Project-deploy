import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { TextField, Modal } from '@/components/ui';
import EmptyState from '@/components/common/EmptyState';
import { seasonsService, episodesService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { isPlayable } from '@/utils/video';
import { cn } from '@/utils/cn';
import type { GetSeriesDto, GetSeasonDto, GetEpisodeDto, CreateEpisodeDto, Guid } from '@/types/api';

/**
 * Seasons & Episodes manager for a single series, launched from the Series admin
 * list. Handles season add/delete and full episode CRUD — including the actual
 * `videoUrl` used for playback on the site. The episode table shows a "Video"
 * indicator so admins can see at a glance which episodes are streamable.
 */
export default function AdminSeriesEpisodesModal({
  open,
  series,
  onClose,
}: {
  open: boolean;
  series: GetSeriesDto | null;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const seriesId = series?.id;

  const [selectedSeasonId, setSelectedSeasonId] = useState<Guid | null>(null);
  const [episodeForm, setEpisodeForm] = useState<{ open: boolean; editing: GetEpisodeDto | null }>(
    { open: false, editing: null },
  );
  const [confirmDeleteEp, setConfirmDeleteEp] = useState<GetEpisodeDto | null>(null);

  const seasonsQuery = useQuery({
    queryKey: ['admin-seasons', seriesId],
    queryFn: () => seasonsService.listBySeries(seriesId!),
    enabled: open && !!seriesId,
  });

  const sortedSeasons = useMemo(
    () => [...(seasonsQuery.data ?? [])].sort((a, b) => a.seasonNumber - b.seasonNumber),
    [seasonsQuery.data],
  );

  // Keep a valid season selected as the list loads / changes.
  useEffect(() => {
    if (!open) return;
    if (sortedSeasons.length > 0 && !sortedSeasons.some((s) => s.id === selectedSeasonId)) {
      setSelectedSeasonId(sortedSeasons[0].id);
    } else if (sortedSeasons.length === 0) {
      setSelectedSeasonId(null);
    }
  }, [open, sortedSeasons, selectedSeasonId]);

  const episodesQuery = useQuery({
    queryKey: ['admin-episodes', selectedSeasonId],
    queryFn: () => episodesService.listBySeason(selectedSeasonId!),
    enabled: open && !!selectedSeasonId,
  });

  const sortedEpisodes = useMemo(
    () => [...(episodesQuery.data ?? [])].sort((a, b) => a.episodeNumber - b.episodeNumber),
    [episodesQuery.data],
  );

  const invalidateSeasons = () => qc.invalidateQueries({ queryKey: ['admin-seasons', seriesId] });
  const invalidateEpisodes = () => qc.invalidateQueries({ queryKey: ['admin-episodes', selectedSeasonId] });

  const addSeason = useMutation({
    mutationFn: () => {
      const next = sortedSeasons.reduce((m, s) => Math.max(m, s.seasonNumber), 0) + 1;
      return seasonsService.create(seriesId!, { seasonNumber: next });
    },
    onSuccess: (created) => {
      toast.success(`Season ${created.seasonNumber} added.`);
      invalidateSeasons();
      // Refresh the parent series list so its season/episode counts update.
      qc.invalidateQueries({ queryKey: ['admin-series'] });
      setSelectedSeasonId(created.id);
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not add the season.'),
  });

  const deleteSeason = useMutation({
    mutationFn: (id: Guid) => seasonsService.remove(id),
    onSuccess: () => {
      toast.success('Season deleted.');
      setSelectedSeasonId(null);
      invalidateSeasons();
      qc.invalidateQueries({ queryKey: ['admin-series'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete the season.'),
  });

  const deleteEpisode = useMutation({
    mutationFn: (id: Guid) => episodesService.remove(id),
    onSuccess: () => {
      toast.success('Episode deleted.');
      setConfirmDeleteEp(null);
      invalidateEpisodes();
      qc.invalidateQueries({ queryKey: ['admin-series'] });
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not delete the episode.'),
  });

  const selectedSeason = sortedSeasons.find((s) => s.id === selectedSeasonId) ?? null;

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        size="lg"
        title={series ? `Episodes — ${series.title}` : 'Episodes'}
      >
        {/* Seasons row */}
        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-[13px] font-medium text-white/70">Seasons</label>
            <button
              type="button"
              onClick={() => addSeason.mutate()}
              disabled={addSeason.isPending || !seriesId}
              className="rounded-full border border-reel-red/60 bg-reel-red/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-reel-red/25 disabled:opacity-50"
            >
              {addSeason.isPending ? 'Adding…' : '+ Add season'}
            </button>
          </div>

          {seasonsQuery.isLoading ? (
            <div className="h-9 animate-pulse rounded-lg bg-white/5" />
          ) : sortedSeasons.length === 0 ? (
            <p className="text-sm text-white/40">No seasons yet — add one to start creating episodes.</p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {sortedSeasons.map((s) => (
                <SeasonChip
                  key={s.id}
                  season={s}
                  active={s.id === selectedSeasonId}
                  onSelect={() => setSelectedSeasonId(s.id)}
                  onDelete={() => {
                    if (
                      window.confirm(
                        `Delete Season ${s.seasonNumber} and all of its episodes? This cannot be undone.`,
                      )
                    ) {
                      deleteSeason.mutate(s.id);
                    }
                  }}
                  deleting={deleteSeason.isPending}
                />
              ))}
            </div>
          )}
        </div>

        {/* Episodes for the selected season */}
        {selectedSeason && (
          <div className="border-t border-white/10 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="text-sm font-semibold text-white/85">Season {selectedSeason.seasonNumber} episodes</h4>
              <button
                type="button"
                onClick={() => setEpisodeForm({ open: true, editing: null })}
                className="rounded-full border border-reel-red/60 bg-reel-red/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-reel-red/25"
              >
                + Add episode
              </button>
            </div>

            {episodesQuery.isLoading ? (
              <div className="h-40 animate-pulse rounded-xl bg-white/5" />
            ) : sortedEpisodes.length === 0 ? (
              <EmptyState title="No episodes yet" description="Add the first episode of this season." />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wider text-white/40">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">#</th>
                      <th className="px-3 py-2.5 font-medium">Title</th>
                      <th className="px-3 py-2.5 font-medium">Duration</th>
                      <th className="px-3 py-2.5 text-center font-medium">Video</th>
                      <th className="px-3 py-2.5 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {sortedEpisodes.map((e) => (
                      <tr key={e.id} className="transition-colors hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5 font-mono text-xs text-white/50">{e.episodeNumber}</td>
                        <td className="px-3 py-2.5 text-white/90">{e.title}</td>
                        <td className="px-3 py-2.5 text-white/60">{e.durationMinutes} min</td>
                        <td className="px-3 py-2.5 text-center">
                          <VideoIndicator url={e.videoUrl} />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEpisodeForm({ open: true, editing: e })}
                              className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-white/70 transition-colors hover:border-white/30 hover:text-white"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteEp(e)}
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
            )}
          </div>
        )}
      </Modal>

      {/* Episode create/edit — sibling modal so it stacks above the manager */}
      <EpisodeFormModal
        open={episodeForm.open}
        episode={episodeForm.editing}
        seasonId={selectedSeasonId}
        onClose={() => setEpisodeForm({ open: false, editing: null })}
        onSaved={() => {
          setEpisodeForm({ open: false, editing: null });
          invalidateEpisodes();
          qc.invalidateQueries({ queryKey: ['admin-series'] });
        }}
      />

      {/* Delete episode confirm */}
      <Modal
        open={!!confirmDeleteEp}
        onClose={() => !deleteEpisode.isPending && setConfirmDeleteEp(null)}
        title="Delete episode"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDeleteEp(null)}
              disabled={deleteEpisode.isPending}
              className="rounded-full border border-white/15 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => confirmDeleteEp && deleteEpisode.mutate(confirmDeleteEp.id)}
              disabled={deleteEpisode.isPending}
              className="rounded-full border border-reel-red/60 bg-reel-red/20 px-5 py-2 text-sm font-semibold text-white shadow-glow-sm transition-colors hover:bg-reel-red/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleteEpisode.isPending ? 'Deleting…' : 'Delete episode'}
            </button>
          </>
        }
      >
        <p className="text-sm text-white/70">
          Permanently delete episode{' '}
          <span className="font-semibold text-white">
            {confirmDeleteEp?.episodeNumber}. {confirmDeleteEp?.title}
          </span>
          ? This action is irreversible.
        </p>
      </Modal>
    </>
  );
}

/* ---------------------------- Season chip ---------------------------- */
function SeasonChip({
  season,
  active,
  onSelect,
  onDelete,
  deleting,
}: {
  season: GetSeasonDto;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border py-1 pl-3 pr-1 text-xs font-medium transition-colors',
        active
          ? 'border-reel-red/50 bg-reel-red/15 text-white'
          : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
      )}
    >
      <button type="button" onClick={onSelect} className="focus:outline-none">
        Season {season.seasonNumber}
        <span className="ml-1 text-white/35">· {season.episodesCount}</span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={deleting}
        aria-label={`Delete season ${season.seasonNumber}`}
        className="flex h-5 w-5 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-reel-red/25 hover:text-white disabled:opacity-50"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" className="fill-current">
          <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
        </svg>
      </button>
    </span>
  );
}

/* -------------------------- Video indicator -------------------------- */
function VideoIndicator({ url }: { url?: string | null }) {
  const hasUrl = !!url && url.trim().length > 0;
  if (!hasUrl) return <span className="text-white/25">—</span>;
  // Amber tick when a URL is set but not a recognized playable source.
  const playable = isPlayable(url);
  return (
    <span
      title={playable ? 'Playable video set' : 'Video URL set (unrecognized source)'}
      className={cn(
        'inline-flex h-5 w-5 items-center justify-center rounded-full',
        playable ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400',
      )}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </span>
  );
}

/* ------------------------ Episode create/edit ------------------------ */
interface EpForm {
  episodeNumber: string;
  title: string;
  durationMinutes: string;
  videoUrl: string;
}
const EMPTY_EP: EpForm = { episodeNumber: '', title: '', durationMinutes: '', videoUrl: '' };

function EpisodeFormModal({
  open,
  episode,
  seasonId,
  onClose,
  onSaved,
}: {
  open: boolean;
  episode: GetEpisodeDto | null;
  seasonId: Guid | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!episode;
  const [form, setForm] = useState<EpForm>(EMPTY_EP);
  const [errors, setErrors] = useState<Partial<Record<keyof EpForm, string>>>({});

  useEffect(() => {
    if (!open) return;
    if (episode) {
      setForm({
        episodeNumber: String(episode.episodeNumber),
        title: episode.title ?? '',
        durationMinutes: String(episode.durationMinutes),
        videoUrl: episode.videoUrl ?? '',
      });
    } else {
      setForm(EMPTY_EP);
    }
    setErrors({});
  }, [open, episode]);

  const set = <K extends keyof EpForm>(key: K, value: EpForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const mutation = useMutation({
    mutationFn: () => {
      const videoUrl = form.videoUrl.trim() ? form.videoUrl.trim() : null;
      if (isEdit) {
        return episodesService.update(episode!.id, {
          episodeNumber: Number(form.episodeNumber),
          title: form.title.trim(),
          durationMinutes: Number(form.durationMinutes),
          videoUrl,
        });
      }
      const dto: CreateEpisodeDto = {
        episodeNumber: Number(form.episodeNumber),
        title: form.title.trim(),
        durationMinutes: Number(form.durationMinutes),
        videoUrl,
        seasonId: seasonId!,
      };
      return episodesService.create(seasonId!, dto);
    },
    onSuccess: () => {
      toast.success(isEdit ? 'Episode updated.' : 'Episode created.');
      onSaved();
    },
    onError: (e) => toast.error(extractApiError(e).message ?? 'Could not save the episode.'),
  });

  function validate(): boolean {
    const next: Partial<Record<keyof EpForm, string>> = {};
    const n = Number(form.episodeNumber);
    if (!form.episodeNumber || !Number.isInteger(n) || n < 1) next.episodeNumber = 'Enter a positive episode number.';
    if (!form.title.trim()) next.title = 'Title is required.';
    const d = Number(form.durationMinutes);
    if (!form.durationMinutes || !Number.isFinite(d) || d < 0) next.durationMinutes = 'Enter a valid duration.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit() {
    if (!seasonId) {
      toast.error('Select a season first.');
      return;
    }
    if (!validate()) return;
    mutation.mutate();
  }

  return (
    <Modal
      open={open}
      onClose={() => !mutation.isPending && onClose()}
      title={isEdit ? 'Edit episode' : 'New episode'}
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
            {mutation.isPending ? 'Saving…' : isEdit ? 'Save changes' : 'Create episode'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Episode # *"
            type="number"
            min={1}
            value={form.episodeNumber}
            onChange={(e) => set('episodeNumber', e.target.value)}
            error={errors.episodeNumber}
            placeholder="1"
          />
          <TextField
            label="Duration (min) *"
            type="number"
            min={0}
            value={form.durationMinutes}
            onChange={(e) => set('durationMinutes', e.target.value)}
            error={errors.durationMinutes}
            placeholder="45"
          />
        </div>

        <TextField
          label="Title *"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          error={errors.title}
          placeholder="e.g. Pilot"
        />

        <TextField
          label="Video URL"
          value={form.videoUrl}
          onChange={(e) => set('videoUrl', e.target.value)}
          placeholder="https://… (YouTube link or direct .mp4)"
          hint="The actual playable video for this episode. YouTube watch links or direct media files (.mp4/.webm…)."
        />
      </div>
    </Modal>
  );
}
