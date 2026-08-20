import { Suspense, lazy, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import CountryPanel from './CountryPanel';
import { useCountriesWithUnlock, useMapStats, useCountryCatalog } from './hooks';
import type { SelectedCountry } from './GlobeView';

// three + react-globe.gl are heavy (~2.9 MB) — isolate them in their own async chunk
const importGlobe = () => import('./GlobeView');
const GlobeView = lazy(importGlobe);

export default function MapPage() {
  const countries = useCountriesWithUnlock();
  const stats = useMapStats();
  const catalog = useCountryCatalog();
  const [selected, setSelected] = useState<SelectedCountry | null>(null);
  const [globeReady, setGlobeReady] = useState(false);

  // Warm the heavy globe chunk on first paint so its download + WebGL init overlap
  // the (now cached, fast) countries fetch instead of starting only after it.
  useEffect(() => {
    importGlobe();
  }, []);

  return (
    <div className="relative -mt-4 h-[calc(100vh-7rem)] w-full overflow-hidden">
      {/* Mount the globe immediately with whatever country data is available (it renders
          its polygons from the bundled atlas, not the API, so it never has to wait on the
          fetch) — colours fill in when the data lands. This keeps the ~1.5s WebGL init off
          the tail end of the fetch and runs the two in parallel. */}
      <Suspense fallback={null}>
        <GlobeView
          countries={countries.data ?? []}
          completedByCountry={catalog.completedByCountry}
          watchedByCountry={catalog.watchedByCountry}
          inProgressByCountry={catalog.inProgressByCountry}
          onSelect={setSelected}
          onReady={() => setGlobeReady(true)}
        />
      </Suspense>

      {/* Loader stays over the globe area until it has actually painted its first frame,
          so the unavoidable chunk-load + WebGL init reads as an intentional load. */}
      {!globeReady && (
        <div className="pointer-events-none absolute inset-0">
          <GlobeLoader />
        </div>
      )}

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
