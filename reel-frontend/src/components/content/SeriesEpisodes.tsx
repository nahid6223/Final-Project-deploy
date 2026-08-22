import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { seasonsService, episodesService } from '@/api/services';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { runtime } from '@/utils/tmdb';
import { isPlayable, isTelegramUrl } from '@/utils/video';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import type { Guid } from '@/types/api';
import WatchTogetherButton from '@/features/watchRoom/WatchTogetherButton';
import { useContentModal } from './ContentModalContext';
import { useWatchHistory, useToggleEpisode, useSetSeasonWatched } from './hooks';

/** Small filled play triangle. */
function PlayGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" className="fill-current">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

type CheckState = 'off' | 'on' | 'partial';

/** Red-noir tri-state check control (episode = on/off, season header = on/off/partial). */
function WatchCheck({
  state,
  onClick,
  disabled,
  label,
  size = 'md',
}: {
  state: CheckState;
  onClick: () => void;
  disabled?: boolean;
  label: string;
  size?: 'sm' | 'md';
}) {
  const box = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={state === 'on'}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-md border transition-colors',
        box,
        state === 'on'
          ? 'border-reel-red/60 bg-reel-red/80 text-white'
          : state === 'partial'
            ? 'border-reel-red/60 bg-reel-red/25 text-reel-red-soft'
            : 'border-white/20 bg-white/[0.03] text-transparent hover:border-white/40',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      {state === 'partial' ? (
        <svg width="14" height="14" viewBox="0 0 24 24" className="fill-current"><rect x="5" y="11" width="14" height="2.5" rx="1.25" /></svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6 9 17l-5-5" /></svg>
      )}
    </button>
  );
}

/** Episode list for the selected season, with per-episode + whole-season watched toggles. */
function SeasonEpisodes({
  seasonId,
  completed,
  positions,
  requireAuth,
  upcoming,
}: {
  seasonId: Guid;
  completed: Set<Guid>;
  /** episodeId → saved playback position (seconds), for resume. */
  positions: Map<Guid, number>;
  requireAuth: () => boolean;
  /** True when the parent series is unreleased ("Coming Soon") — gates Watch Together. */
  upcoming: boolean;
}) {
  const { data: episodes, isLoading } = useQuery({
    queryKey: ['season-episodes', seasonId],
    queryFn: () => episodesService.listBySeason(seasonId),
    staleTime: 5 * 60_000,
  });

  const toggleEpisode = useToggleEpisode();
  const setSeasonWatched = useSetSeasonWatched();
  // Shared player: mounts VideoPlayerOverlay AND saves playback position (PositionSeconds),
  // so watching from here resumes + feeds Continue Watching, same as the Home shelf.
  const modal = useContentModal();

  const sorted = useMemo(
    () => [...(episodes ?? [])].sort((a, b) => a.episodeNumber - b.episodeNumber),
    [episodes],
  );

  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-white/5" />;
  if (sorted.length === 0) return <p className="py-6 text-center text-sm text-white/40">No episodes in this season yet.</p>;

  const watchedCount = sorted.filter((e) => completed.has(e.id)).length;
  const seasonState: CheckState = watchedCount === 0 ? 'off' : watchedCount === sorted.length ? 'on' : 'partial';
  const busy = setSeasonWatched.isPending || toggleEpisode.isPending;

  const onSeasonToggle = () => {
    if (!requireAuth()) return;
    // "on" (all watched) → unwatch all; otherwise → mark all watched.
    setSeasonWatched.mutate({ seasonId, watched: seasonState !== 'on' });
  };

  const onEpisodeToggle = (episodeId: Guid) => {
    if (!requireAuth()) return;
    toggleEpisode.mutate(episodeId);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-white/10">
      {/* Season header — bulk toggle + progress */}
      <div className="flex items-center gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-2.5">
        <WatchCheck state={seasonState} onClick={onSeasonToggle} disabled={busy} label="Mark whole season watched" />
        <span className="text-sm font-medium text-white/80">
          {seasonState === 'on' ? 'Watched — mark season unwatched' : 'Mark whole season watched'}
        </span>
        <span className="ml-auto font-mono text-xs text-white/40">{watchedCount}/{sorted.length}</span>
      </div>

      <ul className="divide-y divide-white/5">
        {sorted.map((e) => {
          const isWatched = completed.has(e.id);
          return (
            <li key={e.id} className={cn('flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]', isWatched && 'bg-white/[0.015]')}>
              <span className="w-6 shrink-0 text-center font-mono text-xs text-white/35">{e.episodeNumber}</span>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm', isWatched ? 'text-white/55' : 'text-white/90')}>{e.title}</p>
                {runtime(e.durationMinutes) && (
                  <p className="text-xs text-white/35">{runtime(e.durationMinutes)}</p>
                )}
              </div>
              {(isPlayable(e.videoUrl) || isTelegramUrl(e.videoUrl)) && (
                <>
                  <button
                    type="button"
                    onClick={() => modal.playEpisodeById(e.id, positions.get(e.id) ?? 0)}
                    aria-label={`Play episode ${e.episodeNumber}`}
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-reel-red/50 bg-reel-red/15 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-reel-red/25"
                  >
                    <PlayGlyph />
                    Play
                  </button>
                  {!upcoming && <WatchTogetherButton episodeId={e.id} contentTitle={e.title} variant="compact" />}
                </>
              )}
              <WatchCheck
                size="sm"
                state={isWatched ? 'on' : 'off'}
                onClick={() => onEpisodeToggle(e.id)}
                disabled={busy}
                label={isWatched ? `Mark episode ${e.episodeNumber} unwatched` : `Mark episode ${e.episodeNumber} watched`}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Per-episode watch tracking for a series: a season selector (shown when >1 season) plus the
 * selected season's episode list. Watched state is derived from the user's global watch history.
 * NOTE: the Episode entity stores only number/title/duration — no overview or still image exist
 * to display.
 */
export default function SeriesEpisodes({ seriesId, upcoming = false }: { seriesId: Guid; upcoming?: boolean }) {
  const userId = useCurrentUserId();
  const history = useWatchHistory();

  const { data: seasons, isLoading } = useQuery({
    queryKey: ['series-seasons', seriesId],
    queryFn: () => seasonsService.listBySeries(seriesId),
    staleTime: 5 * 60_000,
  });

  const sortedSeasons = useMemo(
    () => [...(seasons ?? [])].sort((a, b) => a.seasonNumber - b.seasonNumber),
    [seasons],
  );

  const [selectedId, setSelectedId] = useState<Guid | null>(null);
  // Default to (and keep valid) the first season once loaded.
  useEffect(() => {
    if (sortedSeasons.length > 0 && !sortedSeasons.some((s) => s.id === selectedId)) {
      setSelectedId(sortedSeasons[0].id);
    }
  }, [sortedSeasons, selectedId]);

  const completed = useMemo(() => {
    const set = new Set<Guid>();
    for (const r of history.data ?? []) if (r.episodeId && r.isCompleted) set.add(r.episodeId);
    return set;
  }, [history.data]);

  // episodeId → saved playback position (seconds), so Play resumes where the user left off.
  const positions = useMemo(() => {
    const map = new Map<Guid, number>();
    for (const r of history.data ?? []) if (r.episodeId && r.positionSeconds > 0) map.set(r.episodeId, r.positionSeconds);
    return map;
  }, [history.data]);

  const requireAuth = () => {
    if (!userId) {
      toast.info('Sign in to track episodes.');
      return false;
    }
    return true;
  };

  return (
    <div className="border-t border-white/5 pt-4">
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/40">Episodes</h3>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-xl bg-white/5" />
      ) : sortedSeasons.length === 0 ? (
        <p className="py-6 text-center text-sm text-white/40">No seasons have been added for this series yet.</p>
      ) : (
        <div className="space-y-3">
          {/* Season selector — only when there's more than one season */}
          {sortedSeasons.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {sortedSeasons.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    s.id === selectedId
                      ? 'border-reel-red/50 bg-reel-red/15 text-white'
                      : 'border-white/10 text-white/55 hover:border-white/25 hover:text-white',
                  )}
                >
                  Season {s.seasonNumber}
                </button>
              ))}
            </div>
          )}

          {selectedId && (
            <SeasonEpisodes seasonId={selectedId} completed={completed} positions={positions} requireAuth={requireAuth} upcoming={upcoming} />
          )}
        </div>
      )}
    </div>
  );
}
