import { useState } from 'react';
import RedNoirBackground from '@/components/common/RedNoirBackground';
import ContentShelf from '@/components/common/ContentShelf';
import EmptyState from '@/components/common/EmptyState';
import {
  ShinyButton,
  GlassNavbar,
  PosterCard,
  BentoCard,
  PricingCard,
  Modal,
  FilterPill,
  RatingStars,
  ShelfSkeleton,
} from '@/components/ui';
import type { NavItem, PricingTier } from '@/components/ui';

// TMDB public CDN posters (real art, per the brief — no placeholder blocks)
const POSTERS = [
  { id: '1', title: 'Dune: Part Two', posterUrl: 'https://image.tmdb.org/t/p/w500/8b8R8l88Qje9dn9OE8PY05Nxl1X.jpg', rating: 8.4 },
  { id: '2', title: 'Oppenheimer', posterUrl: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg', rating: 8.1 },
  { id: '3', title: 'The Batman', posterUrl: 'https://image.tmdb.org/t/p/w500/74xTEgt7R36Fpooo50r9T25onhq.jpg', rating: 7.8 },
  { id: '4', title: 'Blade Runner 2049', posterUrl: 'https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg', rating: 8.0 },
  { id: '5', title: 'Joker', posterUrl: 'https://image.tmdb.org/t/p/w500/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg', rating: 8.2 },
  { id: '6', title: 'Interstellar', posterUrl: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg', rating: 8.6 },
  { id: '7', title: 'No Poster Example', posterUrl: null, rating: null },
];

const NAV: NavItem[] = [
  { key: 'home', label: 'Home' },
  { key: 'discover', label: 'Discover' },
  { key: 'map', label: 'Map' },
  { key: 'duel', label: 'Duel' },
  { key: 'store', label: 'Store' },
];

const TIERS: PricingTier[] = [
  { name: 'Standard', price: '$0', tagline: 'Get started', perks: ['HD streaming', 'Watchlist', 'Community groups'] },
  { name: 'Pro', price: '$9', tagline: 'For cinephiles', featured: true, perks: ['4K streaming', 'Duels & tournaments', 'Country unlock map', 'Priority support'] },
  { name: 'Pro Plus', price: '$16', tagline: 'The full reel', perks: ['Everything in Pro', 'Early access', 'Exclusive store items', 'Offline downloads'] },
];

/**
 * Design-system showcase — every red-noir primitive on one page so the look can
 * be verified before feature work begins. This is a temporary dev surface.
 */
export default function Showcase() {
  const [active, setActive] = useState('home');
  const [genre, setGenre] = useState('All');
  const [modal, setModal] = useState(false);
  const [rating, setRating] = useState(4);

  return (
    <div className="relative min-h-screen">
      <RedNoirBackground />

      <GlassNavbar
        items={NAV}
        activeKey={active}
        onSelect={setActive}
        brand={
          <span className="font-display text-lg font-extrabold tracking-tightest text-white">
            RE<span className="text-reel-red">E</span>L
          </span>
        }
        right={<ShinyButton size="sm">Sign In</ShinyButton>}
      />

      {/* HERO */}
      <section className="mx-auto flex min-h-[88vh] max-w-6xl flex-col justify-center px-6 pt-28">
        <p className="eyebrow animate-fade-up stagger-1">Red Noir · Design System</p>
        <h1 className="mt-4 max-w-3xl animate-fade-up stagger-2 font-display text-6xl font-extrabold leading-[0.95] tracking-tightest text-white sm:text-8xl">
          The <span className="text-red-gradient text-glow">cinematic</span> streaming brand.
        </h1>
        <p className="mt-6 max-w-xl animate-fade-up stagger-3 text-lg font-light text-white/60">
          A premium, motion-rich interface system — pure black, a single red accent, and
          glass surfaces — built for REEL.
        </p>
        <div className="mt-9 flex animate-fade-up stagger-4 flex-wrap gap-4">
          <ShinyButton size="lg" leftIcon={<PlayIcon />}>Play Featured</ShinyButton>
          <ShinyButton size="lg" variant="ghost">More Info</ShinyButton>
        </div>
      </section>

      <main className="mx-auto max-w-6xl space-y-20 px-6 pb-32">
        {/* SHELVES */}
        <ContentShelf title="Trending Now" eyebrow="Populated with real poster art">
          {POSTERS.map((p) => (
            <PosterCard key={p.id} title={p.title} posterUrl={p.posterUrl} rating={p.rating} onClick={() => setModal(true)} />
          ))}
        </ContentShelf>

        <ContentShelf title="Continue Watching" eyebrow="With progress">
          {POSTERS.slice(0, 5).map((p, i) => (
            <PosterCard key={p.id} title={p.title} posterUrl={p.posterUrl} progress={[72, 40, 15, 88, 55][i]} subtitle={`S1:E${i + 1}`} />
          ))}
        </ContentShelf>

        {/* FILTERS */}
        <section>
          <p className="eyebrow mb-3">Filter pills</p>
          <div className="flex flex-wrap gap-2">
            {['All', 'Action', 'Sci-Fi', 'Drama', 'Thriller', 'Noir'].map((g) => (
              <FilterPill key={g} active={genre === g} onClick={() => setGenre(g)}>{g}</FilterPill>
            ))}
          </div>
        </section>

        {/* BENTO */}
        <section>
          <p className="eyebrow mb-4">Bento feature grid</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:grid-rows-2">
            <BentoCard className="md:col-span-2 md:row-span-2" eyebrow="Module" title="Country Unlock Map" description="An interactive 3D globe — unlock countries as you watch films from around the world." icon={<GlobeIcon />} />
            <BentoCard eyebrow="Module" title="Duels" description="Vote in film-vs-film tournament brackets." icon={<SwordIcon />} />
            <BentoCard eyebrow="Module" title="Streak" description="Keep your daily watch streak alive." icon={<FlameIcon />} />
          </div>
        </section>

        {/* PRICING */}
        <section>
          <p className="eyebrow mb-6 text-center">Subscription tiers · frontend-only</p>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 md:items-center">
            {TIERS.map((t) => (
              <PricingCard key={t.name} tier={t} onChoose={() => setModal(true)} />
            ))}
          </div>
        </section>

        {/* MISC: rating, skeletons, empty */}
        <section className="grid gap-6 md:grid-cols-3">
          <div className="glass rounded-2xl p-6">
            <p className="eyebrow mb-3">Rating input</p>
            <RatingStars value={rating} onChange={setRating} size={26} />
            <p className="mt-2 text-sm text-white/50">Rated {rating}/5</p>
          </div>
          <div className="glass rounded-2xl p-6">
            <p className="eyebrow mb-3">Skeleton loaders</p>
            <ShelfSkeleton count={3} />
          </div>
          <EmptyState title="Nothing here yet" description="Empty states stay on-brand." />
        </section>

        {/* FOOTER wordmark */}
        <footer className="relative overflow-hidden pt-10">
          <p className="wordmark-ghost pointer-events-none select-none text-center font-display text-[24vw]">REEL</p>
        </footer>
      </main>

      <Modal open={modal} onClose={() => setModal(false)} title="Coming soon" footer={<ShinyButton size="sm" variant="ghost" onClick={() => setModal(false)}>Got it</ShinyButton>}>
        This is a placeholder action — the real flow arrives with its feature module.
      </Modal>
    </div>
  );
}

const PlayIcon = () => (<svg width="16" height="16" viewBox="0 0 24 24" className="fill-current"><path d="M8 5v14l11-7z" /></svg>);
const GlobeIcon = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 010 18M12 3a15 15 0 000 18" /></svg>);
const SwordIcon = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 5l5-2-2 5-9 9-3 1 1-3 9-9z" /></svg>);
const FlameIcon = () => (<svg width="20" height="20" viewBox="0 0 24 24" className="fill-current"><path d="M12 2s5 4 5 9a5 5 0 01-10 0c0-2 1-3 1-3s0 2 2 2c1 0 1-1 1-2s-2-3-2-5 3-1 3-1z" /></svg>);
