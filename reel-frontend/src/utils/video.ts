/**
 * Video-source helpers shared by the hero trailer background, the film player,
 * and the film modal. Trailers in this backend are YouTube watch URLs; the actual
 * film `videoUrl` may be a YouTube URL or a direct media file (or null).
 */

/** Extract the 11-char YouTube id from a watch/short/embed URL, or null. */
export function youTubeId(url?: string | null): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export interface EmbedOptions {
  autoplay?: boolean;
  mute?: boolean;
  loop?: boolean;
  controls?: boolean;
  /** Background mode: hide chrome, disable interaction/keyboard, enable JS API. */
  background?: boolean;
}

/** Build a YouTube embed URL for the given watch URL, or null if it isn't YouTube. */
export function youTubeEmbed(url?: string | null, opts: EmbedOptions = {}): string | null {
  const id = youTubeId(url);
  if (!id) return null;
  const p = new URLSearchParams();
  if (opts.autoplay) p.set('autoplay', '1');
  if (opts.mute) p.set('mute', '1');
  if (opts.loop) {
    p.set('loop', '1');
    p.set('playlist', id); // required for a single-video loop
  }
  p.set('controls', opts.controls === false ? '0' : '1');
  p.set('playsinline', '1');
  p.set('rel', '0');
  p.set('modestbranding', '1');
  if (opts.background) {
    p.set('showinfo', '0');
    p.set('iv_load_policy', '3'); // no annotations
    p.set('disablekb', '1');
    p.set('fs', '0');
    p.set('enablejsapi', '1'); // allow mute/unMute via postMessage
    if (typeof window !== 'undefined') p.set('origin', window.location.origin);
  }
  return `https://www.youtube.com/embed/${id}?${p.toString()}`;
}

const VIDEO_FILE_RE = /\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i;

/** True when the URL points at a directly-playable media file (not a page/embed). */
export function isDirectVideoFile(url?: string | null): boolean {
  return !!url && VIDEO_FILE_RE.test(url);
}

/** Whether we can play this source at all (YouTube or a direct file). */
export function isPlayable(url?: string | null): boolean {
  return !!youTubeId(url) || isDirectVideoFile(url);
}

/**
 * True when the URL is a Telegram link (t.me / telegram.me). These can't be
 * embedded in our in-app player, so the Play button opens them in a new tab.
 */
export function isTelegramUrl(url?: string | null): boolean {
  return !!url && (url.includes('t.me/') || url.includes('telegram.me/'));
}

/**
 * Central Play-button handler for the Telegram special-case. If `videoUrl` is a
 * Telegram link, open it in a new browser tab and return `true` — the caller
 * should then NOT open the in-app player. Otherwise return `false` so the normal
 * player logic runs unchanged.
 */
export function handlePlayClick(videoUrl?: string | null): boolean {
  if (isTelegramUrl(videoUrl)) {
    window.open(videoUrl!, '_blank', 'noopener,noreferrer');
    return true;
  }
  return false;
}
