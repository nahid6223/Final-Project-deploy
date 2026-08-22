import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { watchRoomsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { useDebouncedValue, useCategorySearchInfinite } from '@/features/search/hooks';
import { posterUrl } from '@/utils/tmdb';
import { isFuture } from '@/utils/date';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';
import type { FilmSearchItemDto, Guid } from '@/types/api';
import CreateRoomModal from './CreateRoomModal';

const ROOM_CODE_RE = /^[A-Za-z0-9]{6}$/;

type Step = 'choice' | 'join' | 'create';

interface SelectedContent {
  filmId?: Guid;
  episodeId?: Guid;
  title: string;
}

/**
 * Profile → "Room" entry point. One modal with an initial Join/Create choice, then a second screen
 * per choice:
 *  - Join: type a 6-char room code → preview it → go to the preview page (or inline error).
 *  - Create: search a film, then hand off to the shared {@link CreateRoomModal} (name → seats →
 *    share link), seeded with the picked film — the same modal the per-film button uses.
 * This complements (does not replace) the shared-link join flow.
 */
export default function RoomEntryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>('choice');
  const [selected, setSelected] = useState<SelectedContent | null>(null);

  // Join
  const [code, setCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  // Create (film search)
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query, 250);
  const filmsQuery = useCategorySearchInfinite<FilmSearchItemDto>('Film', debouncedQuery);
  // Unreleased ("Coming Soon") films can't be watched, so they're not selectable for a room —
  // same release-date guard (isFuture) used for the watched/review actions and the per-film button.
  const results = (filmsQuery.data?.pages.flatMap((p) => p.items) ?? []).filter((f) => !isFuture(f.releaseDate));

  const resetAll = () => {
    setStep('choice');
    setSelected(null);
    setCode('');
    setJoinError(null);
    setJoining(false);
    setQuery('');
  };
  const close = () => {
    onClose();
    resetAll();
  };
  const backToChoice = () => {
    setStep('choice');
    setJoinError(null);
  };

  // A film was picked → delegate the name/seats/share steps to the shared CreateRoomModal,
  // with Back returning to the search step (content still chosen there).
  if (selected) {
    return (
      <CreateRoomModal
        open={open}
        onClose={close}
        onBack={() => setSelected(null)}
        filmId={selected.filmId}
        episodeId={selected.episodeId}
        contentTitle={selected.title}
      />
    );
  }

  const codeValid = ROOM_CODE_RE.test(code.trim());

  const doJoin = async () => {
    const rc = code.trim().toUpperCase();
    if (!ROOM_CODE_RE.test(rc)) {
      setJoinError('Enter a 6-character room code.');
      return;
    }
    setJoining(true);
    setJoinError(null);
    try {
      const preview = await watchRoomsService.getRoomPreview(rc);
      if (!preview.isActive) {
        setJoinError('This room has ended.');
        return;
      }
      close();
      navigate(paths.watchRoomPreview(rc));
    } catch (e) {
      const { status, message } = extractApiError(e);
      setJoinError(status === 404 ? 'Room not found.' : (message ?? 'Could not find that room.'));
    } finally {
      setJoining(false);
    }
  };

  const title = step === 'join' ? 'Join a Room' : step === 'create' ? 'Create a Room' : 'Watch Together';

  const footer: ReactNode =
    step === 'choice' ? undefined : (
      <>
        <ShinyButton variant="ghost" size="sm" onClick={backToChoice}>
          Back
        </ShinyButton>
        {step === 'join' && (
          <ShinyButton variant="solid" size="sm" disabled={!codeValid || joining} onClick={doJoin}>
            {joining ? 'Checking…' : 'Join'}
          </ShinyButton>
        )}
      </>
    );

  return (
    <Modal open={open} onClose={close} title={title} footer={footer}>
      {step === 'choice' && (
        <div className="space-y-4">
          <p className="text-sm text-white/55">Watch a film together, in sync. Join a friend’s room or start your own.</p>
          <div className="grid grid-cols-2 gap-3">
            <ChoiceCard
              onClick={() => setStep('join')}
              label="Join Room"
              hint="Have a code"
              icon={
                <path d="M15 3h6v6M21 3l-9 9M10 5H4a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6" />
              }
            />
            <ChoiceCard
              onClick={() => setStep('create')}
              label="Create Room"
              hint="Start a new one"
              icon={<path d="M12 5v14M5 12h14" />}
            />
          </div>
        </div>
      )}

      {step === 'join' && (
        <div className="space-y-3">
          <p className="text-sm text-white/55">Enter the 6-character room code someone shared with you.</p>
          <TextField
            label="Room code"
            value={code}
            placeholder="ABC123"
            autoFocus
            onChange={(e) => {
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
              setJoinError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') doJoin();
            }}
            className="font-mono tracking-[0.4em]"
          />
          {joinError && <p className="text-sm text-reel-red-soft">{joinError}</p>}
        </div>
      )}

      {step === 'create' && (
        <div className="space-y-3">
          <p className="text-sm text-white/55">Search for a film to watch together.</p>
          <TextField
            label="Film"
            value={query}
            placeholder="Search films…"
            autoFocus
            onChange={(e) => setQuery(e.target.value)}
          />

          <div className="max-h-72 space-y-1 overflow-y-auto">
            {query.trim().length === 0 ? (
              <p className="py-6 text-center text-sm text-white/30">Start typing to find a film.</p>
            ) : filmsQuery.isLoading ? (
              <p className="py-6 text-center text-sm text-white/40">Searching…</p>
            ) : results.length === 0 ? (
              <p className="py-6 text-center text-sm text-white/40">No films match “{query.trim()}”.</p>
            ) : (
              results.map((film) => (
                <button
                  key={film.id}
                  type="button"
                  onClick={() => setSelected({ filmId: film.id, title: film.title })}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-white/5"
                >
                  <div className="h-14 w-10 shrink-0 overflow-hidden rounded bg-noir-300">
                    {posterUrl(film.posterUrl, 'w342') && (
                      <img src={posterUrl(film.posterUrl, 'w342')} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-white/85">{film.title}</span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-white/30">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Large tappable option card for the initial Join/Create choice. */
function ChoiceCard({
  onClick,
  label,
  hint,
  icon,
}: {
  onClick: () => void;
  label: string;
  hint: string;
  icon: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex flex-col items-center gap-2 rounded-2xl border border-white/12 bg-white/[0.03] px-4 py-6 text-center transition-colors',
        'hover:border-reel-red/60 hover:bg-reel-red/[0.06]',
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/12 text-white/70 transition-colors group-hover:border-reel-red/50 group-hover:text-reel-red-soft">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {icon}
        </svg>
      </span>
      <span className="font-semibold text-white">{label}</span>
      <span className="text-xs text-white/40">{hint}</span>
    </button>
  );
}
