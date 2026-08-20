import { useEffect, useMemo, useRef, useState } from 'react';
import Globe, { type GlobeMethods } from 'react-globe.gl';
import * as THREE from 'three';
import { loadCountryFeatures, canonName, pointInFeature, type CountryFeature } from './worldGeo';
import { heatTier } from './hooks';
import type { GetCountryWithUnlockStatusDto } from '@/types/api';

export interface SelectedCountry {
  name: string;
  isUnlocked: boolean;
}

interface GlobeViewProps {
  countries: GetCountryWithUnlockStatusDto[];
  /** canonName(countryName) → started-title count (>=1 completed episode for series),
   *  drives heatmap intensity. */
  completedByCountry: Map<string, number>;
  /** canonName(countryName) → FULLY-watched titles (series need every episode). Backs
   *  the tooltip's "watched" count so it matches the panel's Watched tab. */
  watchedByCountry: Map<string, number>;
  /** canonName(countryName) → partially-watched series. Backs the tooltip's
   *  "in progress" count so it matches the panel's In Progress tab. */
  inProgressByCountry: Map<string, number>;
  onSelect: (c: SelectedCountry) => void;
  /** Fired once the WebGL globe has finished initialising and painted its first frame. */
  onReady?: () => void;
}

// Heatmap shades: tier 0 = dim/gray (no completions), tiers 1–4 = light → deep red.
const TIER_CAP = [
  'rgba(44,44,52,0.60)',
  'rgba(122,32,44,0.74)',
  'rgba(178,26,46,0.84)',
  'rgba(224,30,54,0.92)',
  'rgba(255,45,70,0.99)',
];
const TIER_HOVER = [
  'rgba(122,122,134,0.92)',
  'rgba(168,52,68,0.96)',
  'rgba(216,42,62,0.98)',
  'rgba(255,58,80,1)',
  'rgba(255,96,116,1)',
];

/**
 * The 3D globe. Default export so it can be React.lazy'd (three + globe are a
 * heavy chunk). Unlocked countries glow red, locked ones sit dim; hovering
 * raises + brightens a country, clicking opens its catalog panel.
 */
export default function GlobeView({ countries, completedByCountry, watchedByCountry, inProgressByCountry, onSelect, onReady }: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const [features, setFeatures] = useState<CountryFeature[]>([]);
  const [hover, setHover] = useState<object | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // load world geometry once
  useEffect(() => {
    let alive = true;
    loadCountryFeatures().then((f) => alive && setFeatures(f)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // responsive sizing
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setSize({ w: e.contentRect.width, h: e.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // dark globe surface
  const globeMaterial = useMemo(
    () => new THREE.MeshPhongMaterial({ color: '#0b0b0e', emissive: '#0a0406', emissiveIntensity: 0.6, shininess: 4 }),
    [],
  );

  // Resolve each atlas feature to a backend country. Coordinate (point-in-polygon)
  // matching is authoritative — it's robust to name differences like the atlas's
  // "Turkey" vs the backend's "Türkiye", or abbreviations ("Dem. Rep. Congo").
  // Name matching is only a fallback for countries whose backend record lacks
  // coordinates.
  const countryByFeature = useMemo(() => {
    const map = new Map<CountryFeature, GetCountryWithUnlockStatusDto>();
    if (features.length === 0) return map;

    // 1) name fallback
    const byCanon = new Map<string, GetCountryWithUnlockStatusDto>();
    countries.forEach((c) => byCanon.set(canonName(c.name), c));
    for (const f of features) {
      const c = byCanon.get(canonName(f.properties?.name));
      if (c) map.set(f, c);
    }

    // 2) coordinate match (authoritative — overrides name matches)
    for (const c of countries) {
      if (c.latitude == null || c.longitude == null) continue;
      const f = features.find((ft) => pointInFeature(ft, c.longitude!, c.latitude!));
      if (f) map.set(f, c);
    }

    return map;
  }, [features, countries]);

  const lookup = (d: object) => countryByFeature.get(d as CountryFeature);

  // completed count + tier for a feature (keyed by the matched backend country
  // name, falling back to the atlas name)
  const tierOf = (d: object) => {
    const c = lookup(d);
    const key = canonName(c?.name ?? (d as CountryFeature).properties?.name);
    const completed = completedByCountry.get(key) ?? 0;   // any progress → heatmap intensity
    const watched = watchedByCountry.get(key) ?? 0;       // fully-watched → tooltip "watched"
    const inProgress = inProgressByCountry.get(key) ?? 0; // partial series → tooltip "in progress"
    return { tier: heatTier(completed, c?.isUnlocked ?? false), completed, watched, inProgress, country: c };
  };

  // camera + controls
  useEffect(() => {
    const g = globeRef.current;
    if (!g || features.length === 0) return;
    g.pointOfView({ lat: 22, lng: 8, altitude: 2.5 }, 0);
    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.35;
    controls.enableZoom = true;
    controls.minDistance = 180;
    controls.maxDistance = 600;
  }, [features]);

  const capColor = (d: object) => {
    const { tier } = tierOf(d);
    return (d === hover ? TIER_HOVER : TIER_CAP)[tier];
  };

  return (
    <div ref={containerRef} className="h-full w-full">
      {size.w > 0 && (
        <Globe
          ref={globeRef}
          onGlobeReady={onReady}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(0,0,0,0)"
          globeMaterial={globeMaterial}
          showAtmosphere
          atmosphereColor="#ef233c"
          atmosphereAltitude={0.16}
          polygonsData={features}
          polygonCapColor={capColor}
          polygonSideColor={() => 'rgba(10,10,11,0.75)'}
          polygonStrokeColor={(d: object) => (d === hover ? '#ff4d63' : 'rgba(255,255,255,0.12)')}
          // raise countries by heat tier for a subtle glow-height, hover raises more
          polygonAltitude={(d: object) => (d === hover ? 0.07 : 0.012 + tierOf(d).tier * 0.006)}
          polygonsTransitionDuration={200}
          polygonLabel={(d: object) => {
            const f = d as CountryFeature;
            const { completed, watched, inProgress, country } = tierOf(d);
            const lit = completed > 0 || country?.isUnlocked;
            // Two absolute counts, matching the panel's Watched / In Progress tabs:
            //  - watched   = FULLY-watched titles (films completed, series with every episode)
            //  - inProgress = partially-watched series
            // Omit a zero segment; fall back to Unlocked/Locked when both are zero.
            const segments: string[] = [];
            if (watched > 0) segments.push(`${watched} watched`);
            if (inProgress > 0) segments.push(`${inProgress} in progress`);
            const status = segments.length > 0 ? segments.join(' · ') : country?.isUnlocked ? 'Unlocked' : 'Locked';
            return `<div style="font-family:Inter,sans-serif;font-size:12px;color:#fff;background:rgba(10,10,11,0.85);border:1px solid rgba(239,35,60,0.4);padding:4px 8px;border-radius:8px">
              <strong>${f.properties?.name ?? ''}</strong>
              <span style="color:${lit ? '#ff4d63' : 'rgba(255,255,255,0.4)'}"> · ${status}</span>
            </div>`;
          }}
          onPolygonHover={(d: object | null) => {
            setHover(d);
            const controls = globeRef.current?.controls();
            if (controls) controls.autoRotate = !d;
          }}
          onPolygonClick={(d: object) => {
            const f = d as CountryFeature;
            const c = lookup(d);
            onSelect({ name: c?.name ?? f.properties?.name ?? 'Unknown', isUnlocked: c?.isUnlocked ?? false });
          }}
        />
      )}
    </div>
  );
}
