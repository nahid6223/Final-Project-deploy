import { useMemo } from 'react';

/**
 * The shared cinematic backdrop used across every screen so the brand reads as
 * one system: pure-black base, dark-red ambient wash, blurred glow orbs, a
 * radial-masked grid texture, a faint parallax star-field, and a film-grain overlay.
 *
 * Purely decorative + fixed behind content (pointer-events: none).
 */
export default function RedNoirBackground({ orbs = true }: { orbs?: boolean }) {
  // stable star positions for the lifetime of the mount
  const stars = useMemo(
    () =>
      Array.from({ length: 60 }, () => ({
        top: Math.random() * 100,
        left: Math.random() * 100,
        size: Math.random() * 1.6 + 0.4,
        delay: Math.random() * 4,
        dur: Math.random() * 3 + 2.5,
      })),
    [],
  );

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-noir-0">
      {/* dark-red ambient wash from the top */}
      <div className="absolute inset-0 bg-gradient-to-b from-ember-900/70 via-noir-0 to-noir-0" />

      {/* blurred glow orbs */}
      {orbs && (
        <>
          <div className="absolute -top-32 left-1/2 h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-reel-red/12 blur-[140px]" />
          <div className="absolute bottom-[-10rem] right-[-6rem] h-[30rem] w-[30rem] rounded-full bg-reel-red-deep/12 blur-[130px]" />
        </>
      )}

      {/* fine grid texture, radial-masked */}
      <div className="absolute inset-0 grid-texture opacity-70" />

      {/* parallax star-field */}
      <div className="absolute inset-0">
        {stars.map((s, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              top: `${s.top}%`,
              left: `${s.left}%`,
              width: s.size,
              height: s.size,
              opacity: 0.15,
              animation: `twinkle ${s.dur}s ease-in-out ${s.delay}s infinite`,
            }}
          />
        ))}
      </div>

      {/* vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.85)_100%)]" />
    </div>
  );
}
