/**
 * Store ProfileFrame items have no image asset (their StoreItem.IconUrl is null), so an equipped
 * frame is rendered as a decorative CSS ring/glow around the avatar, keyed by the frame's name.
 * Unknown/owned-but-unmapped names fall back to a reel-red ring; no frame → the default subtle ring.
 */
export function frameRingClass(name?: string | null): string {
  switch ((name ?? '').trim().toLowerCase()) {
    case 'crimson halo':
      return 'ring-4 ring-reel-red/70 shadow-[0_0_26px_-4px_rgba(229,9,20,0.85)]';
    case 'neon pulse':
      return 'ring-4 ring-cyan-400/70 shadow-[0_0_26px_-4px_rgba(34,211,238,0.85)]';
    case 'gold ring':
      return 'ring-4 ring-amber-300/80 shadow-[0_0_24px_-4px_rgba(252,211,77,0.85)]';
    case 'shattered glass':
      return 'ring-4 ring-white/60 shadow-[0_0_24px_-4px_rgba(255,255,255,0.6)]';
    // Exclusive Pro Plus frame — a cool platinum/violet aura, deliberately distinct from the
    // amber "Gold Ring" and the gold PRO PLUS text badge.
    case 'platinum aura':
      return 'ring-4 ring-violet-300/80 shadow-[0_0_30px_-2px_rgba(196,181,253,0.9)]';
    default:
      return name ? 'ring-4 ring-reel-red/60' : 'ring-1 ring-white/10';
  }
}
