import { useEffect, useRef, useState } from 'react';
import { ShinyButton, TextField } from '@/components/ui';

/**
 * Gear icon in the room header → a lightweight popover for changing what plays in the room
 * (paste a YouTube / video URL). Keeps the "add / select a video" control out of the main room view.
 *
 * NOTE: this changes the video **locally** for this viewer. Syncing a video swap to everyone would
 * need a backend "set room video" hub method + broadcast (not implemented yet).
 */
export default function RoomSettings({
  hasOverride,
  onApply,
  onReset,
}: {
  hasOverride: boolean;
  onApply: (url: string) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const apply = () => {
    const v = url.trim();
    if (!v) return;
    onApply(v);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Room settings"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/70 transition-colors hover:border-reel-red/50 hover:text-white"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-white/10 bg-noir-100 p-4 shadow-2xl">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-white/45">Change video</p>
          <p className="mb-3 text-xs text-white/50">Paste a YouTube or video link to play something else in the room.</p>
          <TextField
            label="Video URL"
            value={url}
            placeholder="https://youtube.com/watch?v=…"
            autoFocus
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') apply();
            }}
          />
          <div className="mt-3 flex justify-end gap-2">
            {hasOverride && (
              <ShinyButton variant="ghost" size="sm" onClick={() => { onReset(); setOpen(false); }}>
                Reset
              </ShinyButton>
            )}
            <ShinyButton variant="solid" size="sm" disabled={!url.trim()} onClick={apply}>
              Set video
            </ShinyButton>
          </div>
        </div>
      )}
    </div>
  );
}
