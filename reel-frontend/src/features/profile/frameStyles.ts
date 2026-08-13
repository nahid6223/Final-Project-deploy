/**
 * Store ProfileFrame items have no image asset (their StoreItem.IconUrl is null), so an equipped
 * frame is a decorative treatment around the avatar, keyed by the frame's name. Simple frames are a
 * CSS ring/glow; premium frames add a spinning gradient ring, an animated neon pulse, or a square
 * shape. Rendered by the shared <FramedAvatar> (profile + Store preview stay in lockstep).
 */
export interface FrameStyle {
  /** Classes applied directly to the (box-shadow-ringed) avatar element. */
  ring: string;
  /** When set, the avatar gets a spinning gradient-ring underlay with this background class. */
  gradient?: string;
  /** Square avatar shape instead of the default circle. */
  square?: boolean;
}

export function frameStyle(name?: string | null): FrameStyle {
  switch ((name ?? '').trim().toLowerCase()) {
    // ---- simple rings (flat colour + glow) ----
    case 'crimson halo':
      return { ring: 'ring-4 ring-reel-red/70 shadow-[0_0_26px_-4px_rgba(229,9,20,0.85)]' };
    case 'neon pulse':
      return { ring: 'ring-4 ring-cyan-400/70 shadow-[0_0_26px_-4px_rgba(34,211,238,0.85)]' };
    case 'gold ring':
      return { ring: 'ring-4 ring-amber-300/80 shadow-[0_0_24px_-4px_rgba(252,211,77,0.85)]' };
    case 'shattered glass':
      return { ring: 'ring-4 ring-white/60 shadow-[0_0_24px_-4px_rgba(255,255,255,0.6)]' };
    // Exclusive Pro Plus frame — a cool platinum/violet aura.
    case 'platinum aura':
      return { ring: 'ring-4 ring-violet-300/80 shadow-[0_0_30px_-2px_rgba(196,181,253,0.9)]' };

    // ---- premium frames ----
    // Spinning rainbow-gradient ring (conic gradient underlay, animated by <FramedAvatar>).
    case 'prism halo':
      return { ring: 'ring-1 ring-black/40', gradient: 'bg-[conic-gradient(from_0deg,#ff4d63,#ffb03a,#4ade80,#38bdf8,#a855f7,#ff4d63)]' };
    // Pulsing neon ring (animated box-shadow, .frame-neon in index.css).
    case 'neon circuit':
      return { ring: 'frame-neon' };
    // Retro squared frame.
    case 'pixel edge':
      return { ring: 'ring-4 ring-emerald-300/80 shadow-[0_0_18px_-3px_rgba(110,231,183,0.75)]', square: true };

    default:
      return { ring: name ? 'ring-4 ring-reel-red/60' : 'ring-1 ring-white/10' };
  }
}

/** Back-compat: just the ring classes (used where the full <FramedAvatar> isn't wired, e.g. small chips). */
export function frameRingClass(name?: string | null): string {
  return frameStyle(name).ring;
}
