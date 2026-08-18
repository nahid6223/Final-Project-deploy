import { useState } from 'react';
import { useCurrentUserId } from '@/hooks/useCurrentUserId';
import { toast } from '@/store/uiStore';
import { cn } from '@/utils/cn';
import type { Guid } from '@/types/api';
import CreateRoomModal from './CreateRoomModal';

/** Two people / sync glyph. */
function WatchTogetherGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="9" cy="8" r="3" />
      <path d="M15.5 6.5a3 3 0 0 1 0 5" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M17 20a5.5 5.5 0 0 0-2.5-4.6" />
    </svg>
  );
}

/**
 * Opens {@link CreateRoomModal} for a concrete film OR episode. Only render where there's a
 * single playable item (film detail modal, episode row) — never on the series overview.
 *  - variant="button": full pill for the film action row
 *  - variant="compact": small pill for dense episode rows
 */
export default function WatchTogetherButton({
  filmId,
  episodeId,
  contentTitle,
  variant = 'button',
}: {
  filmId?: Guid;
  episodeId?: Guid;
  contentTitle: string;
  variant?: 'button' | 'compact';
}) {
  const userId = useCurrentUserId();
  const [open, setOpen] = useState(false);

  const onClick = () => {
    if (!userId) {
      toast.info('Sign in to start a Watch Together room.');
      return;
    }
    setOpen(true);
  };

  return (
    <>
      {variant === 'compact' ? (
        <button
          type="button"
          onClick={onClick}
          aria-label="Watch together"
          className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-white/85 transition-colors hover:border-reel-red/50 hover:text-white"
        >
          <WatchTogetherGlyph size={13} />
          Together
        </button>
      ) : (
        <button
          type="button"
          onClick={onClick}
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors',
            'border-white/15 bg-white/[0.04] text-white/85 hover:border-reel-red/50 hover:text-white',
          )}
        >
          <WatchTogetherGlyph />
          Watch Together
        </button>
      )}

      <CreateRoomModal
        open={open}
        onClose={() => setOpen(false)}
        filmId={filmId}
        episodeId={episodeId}
        contentTitle={contentTitle}
      />
    </>
  );
}
