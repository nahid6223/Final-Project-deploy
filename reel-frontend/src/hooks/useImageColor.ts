import { useEffect, useState } from 'react';
import { extractImageColor, type Rgb } from '@/utils/color';

/** Per-URL cache so re-renders and revisits don't re-sample the same image. */
const cache = new Map<string, Rgb | null>();

/**
 * Resolve a lively ambient color from an image URL (poster/backdrop), for tinting
 * surfaces like the hero. Returns null while loading, for grayscale art, or on any
 * CORS/load failure — callers should treat null as "no tint" and keep their base.
 */
export function useImageColor(url?: string | null): Rgb | null {
  const [color, setColor] = useState<Rgb | null>(() => (url ? cache.get(url) ?? null : null));

  useEffect(() => {
    if (!url) {
      setColor(null);
      return;
    }
    if (cache.has(url)) {
      setColor(cache.get(url)!);
      return;
    }
    let active = true;
    extractImageColor(url).then((c) => {
      cache.set(url, c);
      if (active) setColor(c);
    });
    return () => {
      active = false;
    };
  }, [url]);

  return color;
}
