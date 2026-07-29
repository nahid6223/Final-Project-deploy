import { feature } from 'topojson-client';

type Ring = number[][]; // [ [lng,lat], ... ]
type PolygonCoords = Ring[]; // [outer, ...holes]
interface PolygonGeom {
  type: 'Polygon';
  coordinates: PolygonCoords;
}
interface MultiPolygonGeom {
  type: 'MultiPolygon';
  coordinates: PolygonCoords[];
}

/** A country polygon feature from the bundled world atlas. */
export interface CountryFeature {
  type: 'Feature';
  id?: string | number;
  properties: { name?: string };
  geometry: PolygonGeom | MultiPolygonGeom;
}

let cache: CountryFeature[] | null = null;

/** Load + convert the bundled world topojson to GeoJSON country features (cached). */
export async function loadCountryFeatures(): Promise<CountryFeature[]> {
  if (cache) return cache;
  const res = await fetch('/countries-110m.json');
  if (!res.ok) throw new Error('Failed to load world map data');
  const topo = await res.json();
  // topojson-client's feature() returns a FeatureCollection for a GeometryCollection
  const geo = feature(topo, topo.objects.countries) as unknown as { features: CountryFeature[] };
  cache = geo.features;
  return cache;
}

/* --------------------- coordinate (point-in-polygon) matching --------------------- */

/** Ray-casting: is point (lng,lat) inside a single ring? */
function ringContains(ring: Ring, lng: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Inside the outer ring and not inside any hole. */
function polygonContains(rings: PolygonCoords, lng: number, lat: number): boolean {
  if (!rings.length || !ringContains(rings[0], lng, lat)) return false;
  for (let k = 1; k < rings.length; k++) if (ringContains(rings[k], lng, lat)) return false;
  return true;
}

/** Does this country feature contain the geographic point (lng, lat)? */
export function pointInFeature(f: CountryFeature, lng: number, lat: number): boolean {
  const g = f.geometry;
  if (g.type === 'Polygon') return polygonContains(g.coordinates, lng, lat);
  if (g.type === 'MultiPolygon') return g.coordinates.some((poly) => polygonContains(poly, lng, lat));
  return false;
}

/** Find the atlas feature whose polygon contains (lng, lat), if any. */
export function findFeatureAt(features: CountryFeature[], lng: number, lat: number): CountryFeature | undefined {
  return features.find((f) => pointInFeature(f, lng, lat));
}

/* ------------------------------ name matching (fallback) ------------------------------ */

/** Canonicalize a country name for matching backend names to atlas names. */
export function canonName(name?: string | null): string {
  const k = (name ?? '').toLowerCase().replace(/[^a-z]/g, '');
  return ALIAS[k] ?? k;
}

// Common atlas ⇄ backend name mismatches, all collapsed to one canonical key.
const ALIAS: Record<string, string> = {
  unitedstatesofamerica: 'unitedstates',
  usa: 'unitedstates',
  us: 'unitedstates',
  america: 'unitedstates',
  unitedkingdom: 'unitedkingdom',
  uk: 'unitedkingdom',
  greatbritain: 'unitedkingdom',
  england: 'unitedkingdom',
  russianfederation: 'russia',
  southkorea: 'southkorea',
  republicofkorea: 'southkorea',
  korea: 'southkorea',
  northkorea: 'northkorea',
  czechia: 'czechrepublic',
  czechrepublic: 'czechrepublic',
  uae: 'unitedarabemirates',
  unitedarabemirates: 'unitedarabemirates',
  ivorycoast: 'cotedivoire',
  cotedivoire: 'cotedivoire',
  drc: 'democraticrepublicofthecongo',
  demrepcongo: 'democraticrepublicofthecongo',
  republicofthecongo: 'congo',
  myanmar: 'myanmar',
  burma: 'myanmar',
};
