import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal, ShinyButton, TextField } from '@/components/ui';
import { watchRoomsService } from '@/api/services';
import { extractApiError } from '@/api/axiosConfig';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import { paths } from '@/routes/paths';
import type { Guid } from '@/types/api';

const SEAT_PRESETS = [2, 6, 12, 24] as const;
const DEFAULT_SEATS = 12;
const MAX_NAME = 100;

/** The just-created room — drives the "Room Created" share step. */
interface CreatedRoom {
  roomCode: string;
  name: string;
}

/**
 * Create a Watch Together room for a concrete film OR episode. Two steps: a create form, then a
 * "Room Created" share view (copyable link + Start Watching). Sharing is link-only — there is no
 * join-by-code UI here. Shared by both entry points:
 *  - the per-film/episode "Watch Together" button (pre-selected content, no `onBack`)
 *  - the profile → Room → Create flow (content chosen via search; `onBack` returns to that search)
 */
export default function CreateRoomModal({
  open,
  onClose,
  onBack,
  filmId,
  episodeId,
  contentTitle,
}: {
  open: boolean;
  onClose: () => void;
  /** When provided, the create step shows "Back" (→ here) instead of "Cancel" (→ close). */
  onBack?: () => void;
  filmId?: Guid;
  episodeId?: Guid;
  contentTitle: string;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [maxSeats, setMaxSeats] = useState<number>(DEFAULT_SEATS);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedRoom | null>(null);

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0 && trimmed.length <= MAX_NAME && !submitting;

  // Reset the whole flow so a reopened modal starts fresh on the form step.
  const handleClose = () => {
    onClose();
    setName('');
    setMaxSeats(DEFAULT_SEATS);
    setCreated(null);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const { roomCode } = await watchRoomsService.createRoom(trimmed, filmId, episodeId, maxSeats);
      // Show the share step instead of navigating — the creator needs the link first.
      setCreated({ roomCode, name: trimmed });
    } catch (e) {
      toast.error(extractApiError(e).message ?? 'Could not create the room.');
    } finally {
      setSubmitting(false);
    }
  };

  const shareUrl = created ? `${window.location.origin}${paths.watchRoomPreview(created.roomCode)}` : '';

  const copyLink = () => {
    navigator.clipboard?.writeText(shareUrl).then(
      () => toast.success('Link copied!'),
      () => toast.info(shareUrl),
    );
  };

  const startWatching = () => {
    if (!created) return;
    const roomCode = created.roomCode;
    handleClose();
    navigate(paths.watchRoom(roomCode));
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={created ? 'Room Created' : 'Watch Together'}
      footer={
        created ? (
          <>
            <ShinyButton variant="ghost" size="sm" onClick={copyLink}>
              Copy Link
            </ShinyButton>
            <ShinyButton variant="solid" size="sm" onClick={startWatching}>
              Start Watching
            </ShinyButton>
          </>
        ) : (
          <>
            <ShinyButton variant="ghost" size="sm" onClick={onBack ?? handleClose}>
              {onBack ? 'Back' : 'Cancel'}
            </ShinyButton>
            <ShinyButton variant="solid" size="sm" disabled={!canSubmit} onClick={submit}>
              {submitting ? 'Creating…' : 'Create room'}
            </ShinyButton>
          </>
        )
      }
    >
      {created ? (
        /* ---------------------------- share step ---------------------------- */
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-reel-red/15 text-reel-red shadow-glow-sm">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-white">{created.name}</p>
              <p className="truncate text-sm text-white/50">{contentTitle}</p>
            </div>
          </div>

          <div>
            <p className="mb-1.5 block text-[13px] font-medium text-white/70">Share this link</p>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-mono text-sm text-white/80">{shareUrl}</span>
              <button
                type="button"
                onClick={copyLink}
                aria-label="Copy link"
                className="flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-reel-red/50 bg-reel-red/15 px-3 text-xs font-semibold text-white transition-colors hover:bg-reel-red/25"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                </svg>
                Copy
              </button>
            </div>
            <p className="mt-2 text-xs text-white/40">
              Anyone with this link can join from the room preview — no code to type.
            </p>
          </div>
        </div>
      ) : (
        /* ---------------------------- create step --------------------------- */
        <div className="space-y-5">
          <p className="text-sm text-white/55">
            Start a synced room for <span className="font-medium text-white/85">{contentTitle}</span> and
            invite friends with a shareable link.
          </p>

          <div>
            <TextField
              label="Room name"
              value={name}
              maxLength={MAX_NAME}
              placeholder="Friday movie night"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
              autoFocus
            />
            <p className="mt-1 text-right text-[11px] text-white/30">
              {trimmed.length}/{MAX_NAME}
            </p>
          </div>

          <div>
            <p className="mb-1.5 block text-[13px] font-medium text-white/70">Max seats</p>
            <div className="flex flex-wrap gap-2">
              {SEAT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxSeats(n)}
                  className={cn(
                    'rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors',
                    maxSeats === n
                      ? 'border-reel-red/60 bg-reel-red/15 text-white shadow-glow-sm'
                      : 'border-white/15 text-white/60 hover:border-white/30 hover:text-white',
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
