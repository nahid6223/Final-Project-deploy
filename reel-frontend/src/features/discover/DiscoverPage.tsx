import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import MoviesTab from './MoviesTab';
import SeriesTab from './SeriesTab';
import ActorsTab from './ActorsTab';
import { cn } from '@/utils/cn';

type Tab = 'movies' | 'series' | 'actors';
const TABS: { key: Tab; label: string }[] = [
  { key: 'movies', label: 'Movies' },
  { key: 'series', label: 'Series' },
  { key: 'actors', label: 'Actors' },
];

export default function DiscoverPage() {
  const [tab, setTab] = useState<Tab>('movies');

  return (
    <div className="mx-auto max-w-6xl px-6 pb-10">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mb-6">
        <p className="eyebrow mb-2">Browse</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl md:text-6xl">Discover</h1>
      </motion.header>

      {/* tabs */}
      <div className="mb-8 inline-flex rounded-full border border-white/10 bg-noir-100/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn('relative rounded-full px-5 py-2 text-sm font-medium transition-colors', tab === t.key ? 'text-white' : 'text-white/55 hover:text-white/85')}
          >
            {tab === t.key && (
              <motion.span
                layoutId="discover-tab"
                className="absolute inset-0 rounded-full bg-reel-red/15 ring-1 ring-reel-red/50 shadow-glow-sm"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative z-10">{t.label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
        >
          {tab === 'movies' && <MoviesTab />}
          {tab === 'series' && <SeriesTab />}
          {tab === 'actors' && <ActorsTab />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
