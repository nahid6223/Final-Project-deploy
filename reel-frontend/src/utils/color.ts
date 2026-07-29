/**
 * Extract a lively "ambient" color from an image (e.g. a film poster) for tinting
 * the hero. We sample a downscaled copy, take a saturation-weighted average so the
 * artwork's dominant chroma wins over dark/gray areas, then normalize it in HSL so
 * even a dark poster yields a usable glow. Returns null for near-grayscale posters
 * (don't fabricate a hue) or on any load/CORS failure (caller keeps the flat look).
 */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function rgbString({ r, g, b }: Rgb): string {
  return `${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}`;
}

function rgbToHsl({ r, g, b }: Rgb): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  const d = max - min;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const hue = (p: number, q: number, t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (s === 0) return { r: l * 255, g: l * 255, b: l * 255 };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return { r: hue(p, q, h + 1 / 3) * 255, g: hue(p, q, h) * 255, b: hue(p, q, h - 1 / 3) * 255 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function extractImageColor(url: string): Promise<Rgb | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // required so the canvas isn't tainted (TMDB sends ACAO)
    img.decoding = 'async';
    img.onload = () => {
      try {
        const size = 32; // tiny sample is plenty and fast
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let wr = 0, wg = 0, wb = 0, sumW = 0; // saturation-weighted accumulation
        let ar = 0, ag = 0, ab = 0, n = 0; // plain average fallback
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (a < 125) continue;
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const lum = (max + min) / 510; // 0..1
          ar += r; ag += g; ab += b; n++;
          if (lum < 0.08 || lum > 0.95) continue; // ignore black bars / blown highlights
          const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
          const w = sat * sat + 0.03; // colorful pixels dominate
          wr += r * w; wg += g * w; wb += b * w; sumW += w;
        }
        if (n === 0) return resolve(null);

        const avg: Rgb = sumW > 0
          ? { r: wr / sumW, g: wg / sumW, b: wb / sumW }
          : { r: ar / n, g: ag / n, b: ab / n };

        const [h, s, l] = rgbToHsl(avg);
        if (s < 0.08) return resolve(null); // essentially grayscale — keep it neutral
        // normalize so the glow reads regardless of how dark the poster is
        return resolve(hslToRgb(h, clamp(s, 0.5, 0.9), clamp(l, 0.45, 0.62)));
      } catch {
        resolve(null); // tainted canvas / read error
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
