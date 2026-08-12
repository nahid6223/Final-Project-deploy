import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

// Inline SVG film-grain (fractal noise) — no asset/dependency needed.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

// Irregular projector flicker: rapid on/off early, smaller dips later, settling
// solid at 1. Over ~1.1s so the logo is stable well before the exit.
const FLICKER_OPACITY = [0, 1, 0, 1, 0, 1, 0.2, 1, 0.6, 1, 0.9, 1, 1];
const FLICKER_TIMES = [0, 0.04, 0.09, 0.13, 0.18, 0.24, 0.32, 0.42, 0.52, 0.64, 0.78, 0.9, 1];
const FLICKER_DUR = 1.1; // s
const STABLE_AT = FLICKER_DUR; // scale-up + glow begin here
const EXIT_AT_MS = 1550; // start the fade/zoom-out after the glow beat
const EXIT_DUR = 0.4; // s → ~1.95s total

interface IntroAnimationProps {
  /** Called once the exit fade completes; the parent should then unmount this. */
  onDone: () => void;
}

/**
 * Premium cinematic intro (~1.95s). Mounted by App once at the start of each tab/browser
 * session (gated by the sessionStorage `reel_intro_seen` flag); a within-session reload
 * skips it, but a new tab or fresh session replays it.
 * Over a black, film-grained screen the "REEL" wordmark flickers in like an old projector,
 * stabilises sharp, scales up with a crimson glow, then the whole overlay fades and
 * zooms out to reveal the app. NOT skippable — it always plays to completion.
 * Honours prefers-reduced-motion with a quiet fade-in instead of the flicker.
 *
 * The overlay renders OVER the mounting app (it never gates data/app load) and is
 * removed entirely once finished so it can't affect scroll/interaction afterwards.
 */
export default function IntroAnimation({ onDone }: IntroAnimationProps) {
  const [exiting, setExiting] = useState(false);
  const finished = useRef(false);
  const [reduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    // Reduced motion: skip the flicker/glow theatre, just a brief hold then exit.
    const timer = window.setTimeout(() => setExiting(true), reduced ? 450 : EXIT_AT_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  return (
    <motion.div
      aria-hidden
      initial={{ opacity: 1, scale: 1 }}
      animate={{ opacity: exiting ? 0 : 1, scale: exiting ? 1.12 : 1 }}
      transition={{ duration: EXIT_DUR, ease: 'easeInOut' }}
      onAnimationComplete={() => {
        // Only the exit fade should finish the intro (guard against the mount tick).
        if (exiting && !finished.current) {
          finished.current = true;
          onDone();
        }
      }}
      style={{ pointerEvents: 'none' }}
      className="fixed inset-0 z-[200] flex items-center justify-center overflow-hidden bg-black"
    >
      {!reduced && (
        <>
          {/* Film grain, gently shimmering. */}
          <motion.div
            className="absolute inset-0"
            style={{ backgroundImage: GRAIN, backgroundSize: '140px 140px', mixBlendMode: 'screen' }}
            animate={{ opacity: [0.06, 0.13, 0.08, 0.15, 0.09], backgroundPosition: ['0px 0px', '-24px 12px', '16px -20px', '0px 0px'] }}
            transition={{ duration: 0.5, ease: 'linear', repeat: Infinity }}
          />
          {/* Old-projector brightness flicker. */}
          <motion.div
            className="absolute inset-0 bg-white"
            style={{ mixBlendMode: 'overlay' }}
            animate={{ opacity: [0, 0.05, 0, 0.07, 0.01, 0.03] }}
            transition={{ duration: 0.55, ease: 'linear', repeat: Infinity }}
          />
          {/* Subtle vignette for depth. */}
          <div className="absolute inset-0" style={{ background: 'radial-gradient(closest-side, transparent 55%, rgba(0,0,0,0.55) 100%)' }} />
        </>
      )}

      {/* Logo — scales up + glows once stable. */}
      <motion.div
        className="relative"
        initial={{ scale: 1 }}
        animate={{ scale: reduced ? 1 : [1, 1, 1.07] }}
        transition={reduced ? { duration: 0 } : { duration: STABLE_AT + 0.45, times: [0, STABLE_AT / (STABLE_AT + 0.45), 1], ease: 'easeOut' }}
      >
        {/* Crimson glow bloom, fading in as the logo stabilises. */}
        <motion.div
          className="absolute -inset-10 rounded-full"
          style={{ background: 'radial-gradient(closest-side, rgba(239,35,60,0.4), transparent)', filter: 'blur(22px)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: reduced ? 0.35 : 1 }}
          transition={{ delay: reduced ? 0 : STABLE_AT, duration: 0.5, ease: 'easeOut' }}
        />
        <motion.span
          className="relative font-display text-7xl font-extrabold tracking-tightest text-white select-none md:text-8xl"
          style={{ textShadow: '0 0 22px rgba(255,255,255,0.25)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: reduced ? 1 : FLICKER_OPACITY }}
          transition={reduced ? { duration: 0.3, ease: 'easeOut' } : { duration: FLICKER_DUR, times: FLICKER_TIMES, ease: 'linear' }}
        >
          R<span className="text-reel-red">EE</span>L
        </motion.span>
      </motion.div>
    </motion.div>
  );
}
