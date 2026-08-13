import type { CSSProperties } from 'react';

/**
 * Store TextColor items carry no stored hex (their StoreItem.IconUrl is null); like ProfileFrames
 * (frameStyles.ts) they're keyed by name. Simple items are a flat hex; premium items are class-based
 * effects (animated rainbow, metallic gold, neon glow) defined in index.css. `usernameColorProps`
 * returns the `{ className, style }` to spread onto a username label (and the Store swatch) so both
 * the flat and fancy variants render identically everywhere.
 */

interface ColorEffect {
  /** Flat items: the hex used for the colour (and the Store swatch). */
  hex?: string;
  /** Effect items: a CSS class (index.css `text-fx-*`). May combine with `hex` (e.g. neon glow). */
  className?: string;
}

function effect(name?: string | null): ColorEffect {
  switch ((name ?? '').trim().toLowerCase()) {
    // ---- flat colours ----
    case 'blood red':
      return { hex: '#ef233c' };
    case 'electric blue':
      return { hex: '#38bdf8' };
    case 'toxic green':
      return { hex: '#a3e635' };
    case 'royal purple':
      return { hex: '#a855f7' };

    // ---- premium effects ----
    case 'aurora stream':
      return { className: 'text-fx-rainbow' };
    case 'molten gold':
      return { className: 'text-fx-gold' };
    case 'neon voltage':
      return { hex: '#34f5e0', className: 'text-fx-neon' };

    default:
      return { hex: '#ef233c' };
  }
}

/** A representative solid hex for a colour item (Store swatch fallback, non-effect uses). */
export function textColorHex(name?: string | null): string {
  return effect(name).hex ?? '#ef233c';
}

/** `{ className, style }` to spread onto a username label / the Store "Aa" swatch. */
export function usernameColorProps(name?: string | null): { className?: string; style?: CSSProperties } {
  if (!name) return {};
  const e = effect(name);
  return {
    className: e.className,
    style: e.hex ? { color: e.hex } : undefined,
  };
}

/**
 * @deprecated flat-only inline style. Prefer `usernameColorProps` (supports gradient/glow effects).
 * Kept so any older call sites keep compiling.
 */
export function nameColorStyle(colorName?: string | null): CSSProperties | undefined {
  const e = colorName ? effect(colorName) : {};
  return e.hex ? { color: e.hex } : undefined;
}
