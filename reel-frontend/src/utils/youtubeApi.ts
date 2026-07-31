/**
 * Loads the YouTube IFrame Player API once (singleton) and resolves when
 * `window.YT` is ready. Shared by the hero trailer background and the film player
 * so both can drive a real `YT.Player` (needed for programmatic play, seek, and
 * reading `getCurrentTime()` for progress tracking).
 */
declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<any> | null = null;

export function loadYouTubeApi(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('no window'));
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(window.YT);
    };
    if (!document.querySelector('script[data-yt-iframe-api]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.dataset.ytIframeApi = 'true';
      document.head.appendChild(s);
    }
  });
  return apiPromise;
}
