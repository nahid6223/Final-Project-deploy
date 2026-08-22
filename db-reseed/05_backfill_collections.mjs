// ============================================================================
// REEL production reseed — STEP 5: film COLLECTION / franchise backfill
// ----------------------------------------------------------------------------
// Populates Films.TmdbCollectionId / Films.CollectionName from TMDB's
// `belongs_to_collection`, so the film detail page's "<Name> Collection" row links
// sequels/related films (Harry Potter, Avengers, ...). Same idea as the earlier
// tmdb_collections_backfill.sql. Generates a reviewable, idempotent .sql — no DB writes.
//
// Source of truth: the TmdbIds in reel_reseed_films.sql (exactly the films we imported).
// Collection data is read from the .tmdb-cache/ JSONs the film importer already saved
// (belongs_to_collection lives at the top level of /movie/{id}) — so this makes ZERO
// TMDB calls in the normal case. If a cache entry is missing and TMDB_KEY is set, it
// falls back to fetching that one film.
//
// Run:  node db-reseed/05_backfill_collections.mjs        (cache-only)
//   or: TMDB_KEY=<key> node db-reseed/05_backfill_collections.mjs   (allow fallback)
// Out:  db-reseed/reel_collections_backfill.sql
//
// Idempotent + order-independent: UPDATE ... WHERE TmdbId=X no-ops when the film isn't
// present, and re-running just re-sets the same values. Run it AFTER reel_reseed_films.sql
// (or any time — a no-op is harmless).
// ============================================================================
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = join(__dirname, '.tmdb-cache');
const KEY = process.env.TMDB_KEY || null;

// 1) Pull the exact set of imported film TmdbIds from the generated SQL.
const filmsSql = readFileSync(join(__dirname, 'reel_reseed_films.sql'), 'utf8');
const ids = [...new Set([...filmsSql.matchAll(/SELECT 1 FROM Films WHERE TmdbId = (\d+)/g)].map((m) => Number(m[1])))];
console.log(`Imported films: ${ids.length}`);

// Same cache-key scheme as the importer's tmdb(): path + sorted query, non-word -> '_'.
function cachedMovie(id) {
  const params = { language: 'en-US', append_to_response: 'credits,videos' };
  const cacheKey = (`/movie/${id}?` + new URLSearchParams(params).toString()).replace(/[^\w.-]+/g, '_');
  const f = join(CACHE_DIR, cacheKey + '.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}

const esc = (s) => (s ?? '').replace(/'/g, "''");
const updates = [];
let withCollection = 0, cacheMiss = 0, fetched = 0;
const collections = new Map(); // collectionId -> {name, count}

for (const id of ids) {
  let d = cachedMovie(id);
  if (!d) {
    cacheMiss++;
    if (KEY) {
      const r = await fetch(`https://api.themoviedb.org/3/movie/${id}?api_key=${KEY}&language=en-US`);
      if (r.ok) { d = await r.json(); fetched++; }
    }
  }
  const col = d?.belongs_to_collection;
  if (col && col.id) {
    withCollection++;
    const c = collections.get(col.id) || { name: col.name, count: 0 };
    c.count++; collections.set(col.id, c);
    updates.push(`UPDATE Films SET TmdbCollectionId = ${col.id}, CollectionName = N'${esc(col.name)}' WHERE TmdbId = ${id};`);
  }
}

// 2) Emit SQL (BOM + QUOTED_IDENTIFIER for the Films filtered TmdbId index).
const header =
  `-- ============================================================================\n` +
  `-- REEL film COLLECTION backfill (belongs_to_collection) — auto-generated ${new Date().toISOString()}.\n` +
  `-- ${withCollection}/${ids.length} imported films belong to a TMDB collection.\n` +
  `-- Idempotent: UPDATE ... WHERE TmdbId=X no-ops for absent films; safe to re-run.\n` +
  `-- Run AFTER reel_reseed_films.sql.\n` +
  `-- ============================================================================\n` +
  `SET NOCOUNT ON;\nSET QUOTED_IDENTIFIER ON;\nSET XACT_ABORT ON;\nBEGIN TRANSACTION;\n\n`;
const footer = `\nCOMMIT TRANSACTION;\nPRINT 'Collection backfill complete: ${withCollection} films updated.';\n`;
writeFileSync(join(__dirname, 'reel_collections_backfill.sql'), '﻿' + header + updates.join('\n') + '\n' + footer, 'utf8');

// 3) Report — collections with >=2 imported films will actually show a "related films" row.
const multi = [...collections.entries()].filter(([, c]) => c.count >= 2).sort((a, b) => b[1].count - a[1].count);
console.log(`\nDONE. ${withCollection} films in a collection (${collections.size} distinct) -> db-reseed/reel_collections_backfill.sql`);
if (cacheMiss) console.log(`Cache misses: ${cacheMiss}${KEY ? ` (fetched ${fetched} live)` : ' (no TMDB_KEY; left unlinked)'}`);
console.log(`\nFranchises linking 2+ imported films (these show related films on the detail page):`);
for (const [cid, c] of multi) console.log(`  ${String(c.count).padStart(2)}x  ${c.name}  (col ${cid})`);
const singles = withCollection - multi.reduce((n, [, c]) => n + c.count, 0);
if (singles) console.log(`\n(${singles} films are the only imported member of their collection — linked but no sibling to show yet.)`);
