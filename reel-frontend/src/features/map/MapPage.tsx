import { Suspense, lazy, useState } from 'react';
import { motion } from 'framer-motion';
import CountryPanel from './CountryPanel';
import { useCountriesWithUnlock, useMapStats, useCountryCatalog } from './hooks';
import type { SelectedCountry } from './GlobeView';

// three + react-globe.gl are heavy — isolate them in their own async chunk
const GlobeView = lazy(() => import('./GlobeView'));

export default function MapPage() {
  const countries = useCountriesWithUnlock();
  const stats = useMapStats();
  const catalog = useCountryCatalog();
  const [selected, setSelected] = useState<SelectedCountry | null>(null);

  return (
    <div className="relative -mt-4 h-[calc(100vh-7rem)] w-full overflow-hidden">
      {/* globe */}
      <Suspense fallback={<GlobeLoader />}>
        {countries.isLoading || !countries.data ? (
          <GlobeLoader />
        ) : (
          <GlobeView countries={countries.data} completedByCountry={catalog.completedByCountry} onSelect={setSelected} />
        )}
      </Suspense>

      {/* title + hint */}
      <div className="pointer-events-none absolute left-6 top-2 z-10 max-w-sm">
        <p className="eyebrow mb-2">Country Unlock Map</p>
        <h1 className="font-display text-4xl font-extrabold tracking-tightest text-white sm:text-5xl">
          Your world of film
        </h1>
        <p className="mt-3 text-sm text-white/50">
          Drag to rotate · scroll to zoom · click a country to see its catalogue.
        </p>
        <Legend />
      </div>

      {/* stats */}
      <div className="absolute bottom-6 left-6 z-10 flex flex-wrap gap-3">
        <Stat label="Unlocked" value={stats.data ? `${stats.data.unlockedCountries}/${stats.data.totalCountries}` : '—'} />
        <Stat label="Most watched" value={stats.data?.mostWatchedCountryName ?? '—'} />
      </div>

      <CountryPanel
        country={selected}
        byCountry={catalog.byCountry}
        filmsById={catalog.filmsById}
        isLoading={catalog.isLoading}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}

// heatmap swatches — mirror TIER_CAP in GlobeView (dim → deep red)
const LEGEND_SWATCHES = ['#2c2c34', '#7a202c', '#b21a2e', '#e01e36', '#ff2d46'];

function Legend() {
  return (
    <div className="pointer-events-none mt-5">
      <div className="flex items-center gap-2 text-xs text-white/45">
        <span>Fewer watched</span>
        <span className="flex items-center gap-1">
          {LEGEND_SWATCHES.map((c, i) => (
            <span
              key={i}
              className="h-3 w-3 rounded-[3px]"
              style={{ background: c, boxShadow: i >= 3 ? '0 0 6px rgba(239,35,60,0.6)' : undefined }}
            />
          ))}
        </span>
        <span>More</span>
      </div>
      <p className="mt-1.5 text-[11px] text-white/35">Intensity = films completed from that country</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-xl px-4 py-2.5">
      <p className="font-mono text-[10px] uppercase tracking-widest text-white/40">{label}</p>
      <p className="text-sm font-semibold text-white">{value}</p>
    </div>
  );
}

function GlobeLoader() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        className="flex flex-col items-center gap-4"
      >
        <div className="h-16 w-16 rounded-full border-2 border-reel-red/60 shadow-glow" />
        <span className="font-mono text-xs uppercase tracking-widest text-white/40">Rendering globe…</span>
      </motion.div>
    </div>
  );
}
