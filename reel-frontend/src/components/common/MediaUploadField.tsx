import { useRef, useState } from 'react';
import { toast } from '@/store/uiStore';
import { extractApiError } from '@/api/axiosConfig';
import { cn } from '@/utils/cn';
import type { FileUploadResult } from '@/types/api';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;

interface Props {
  /** Allow video files too (Groups). Images-only otherwise (Channels). */
  allowVideo?: boolean;
  /** Performs the actual upload, reporting 0–100 progress. */
  upload: (file: File, onProgress: (percent: number) => void) => Promise<FileUploadResult>;
  value: FileUploadResult | null;
  onChange: (value: FileUploadResult | null) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Red Noir file picker for an image/video attachment: client-side type/size checks, upload with a
 * progress bar, a thumbnail preview, and a remove button. Uploads immediately on selection and
 * emits the stored {url, kind} so the caller stores it via the normal create/update flow.
 */
export default function MediaUploadField({ allowVideo = false, upload, value, onChange, disabled, className }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const uploading = progress !== null;

  const accept = allowVideo
    ? 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm'
    : 'image/jpeg,image/png,image/webp';

  const onFile = async (file?: File) => {
    if (!file) return;
    setError(null);

    const isImage = IMAGE_TYPES.includes(file.type);
    const isVideo = allowVideo && VIDEO_TYPES.includes(file.type);
    if (!isImage && !isVideo) {
      setError(allowVideo ? 'Use an image (jpg/png/webp) or video (mp4/mov/webm).' : 'Use an image (jpg/png/webp).');
      return;
    }
    if (isImage && file.size > MAX_IMAGE) { setError('Image is too large (max 5 MB).'); return; }
    if (isVideo && file.size > MAX_VIDEO) { setError('Video is too large (max 50 MB).'); return; }

    setProgress(0);
    try {
      const result = await upload(file, setProgress);
      onChange(result);
    } catch (e) {
      const msg = extractApiError(e).message ?? 'Upload failed. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className={className}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])}
      />

      {value ? (
        <div className="relative inline-block">
          {value.kind === 'video' ? (
            <video src={value.url} className="max-h-40 rounded-lg border border-white/10" />
          ) : (
            <img src={value.url} alt="attachment preview" className="max-h-40 rounded-lg border border-white/10 object-cover" />
          )}
          <button
            type="button"
            onClick={() => onChange(null)}
            disabled={disabled}
            aria-label="Remove attachment"
            className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-white/80 ring-1 ring-white/20 transition-colors hover:text-white"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" className="fill-current"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" /></svg>
          </button>
        </div>
      ) : uploading ? (
        <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
          <p className="mb-1.5 text-xs text-white/60">Uploading… {progress}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-reel-red transition-[width] duration-150" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => !disabled && inputRef.current?.click()}
          disabled={disabled}
          className={cn(
            'flex items-center gap-2 rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-3 py-2 text-xs font-medium text-white/60',
            'transition-colors hover:border-reel-red/50 hover:text-white/85 disabled:opacity-50',
          )}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
          </svg>
          {allowVideo ? 'Attach image or video' : 'Attach image'}
        </button>
      )}

      {error && <p className="mt-1 text-xs text-reel-red-soft">{error}</p>}
    </div>
  );
}
