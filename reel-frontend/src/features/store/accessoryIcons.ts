/**
 * Accessory Store items ship no image asset (their StoreItem.IconUrl is an emoji glyph fallback).
 * Like frames/colors, they're keyed by Name to a bespoke Red-Noir SVG under
 * public/assets/store-accessories/. Unknown accessories fall through to the emoji glyph.
 */
const ACCESSORY_ICONS: Record<string, string> = {
  'vintage clapperboard': '/assets/store-accessories/clapperboard.svg',
  'film reel pin': '/assets/store-accessories/film-reel.svg',
  'golden ticket': '/assets/store-accessories/golden-ticket.svg',
};

export function accessoryIcon(name?: string | null): string | undefined {
  return ACCESSORY_ICONS[(name ?? '').trim().toLowerCase()];
}
