// ============================================================================
// REEL production reseed — STEP 4: TMDB series importer
// ----------------------------------------------------------------------------
// Same pattern as 03_import_films.mjs (TMDB search -> resolve -> generate SQL,
// never writes to a DB). For each series it also fetches EVERY season via
// /tv/{id}/season/{season_number} and imports every episode.
//
// SCHEMA LIMITATION (important): the Episode entity is minimal —
//   Episode = EpisodeNumber, Title, DurationMinutes, VideoUrl?, SeasonId
//   Season  = SeasonNumber, SeriesId
// There are NO overview / air-date / season-name columns, so TMDB episode
// overview + air_date and season name/overview are FETCHED but DROPPED (nowhere
// to store them). We import episode number, title (name), runtime; season number.
//
// Field mapping (mirrors the film importer):
//   Title       <- TMDB name
//   Description <- overview
//   ReleaseDate <- first_air_date   (series SKIPPED + logged if TMDB has none)
//   ImdbRating  <- vote_average
//   Country     <- production_countries[0] || origin_country[0], by Code (-> US)
//   Genres      <- TV genres mapped to the 18 seeded Categories (see TV_GENRE_MAP)
//   PosterUrl   <- .../w780{poster_path}
//   BackdropUrl <- .../original{backdrop_path}
//   TrailerUrl  <- first YouTube "Trailer" from /videos, else NULL
//   (Series has no Logo/Video columns at all — nothing to set.)
//   Cast        <- credits.cast top 15 -> Actor + SeriesCast (N'Unknown' if empty)
//
// Run:  TMDB_KEY=<v3 key> node db-reseed/04_import_series.mjs
// Out:  db-reseed/reel_reseed_series.sql  + db-reseed/reseed_misses_series.log
// ============================================================================
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const KEY = process.env.TMDB_KEY;
if (!KEY) { console.error('ERROR: set TMDB_KEY to your TMDB v3 API key.'); process.exit(1); }

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = join(__dirname, '.tmdb-cache');
if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });

// ---- Series to import. `alias` = search query when the list title is a typo /
//      non-English name (per the "corrected title in parentheses" note). ----
const RAW_LIST = [
  // Turkish crime drama; TMDB en-title is "Underground" but original_name is "Yeraltı". Pin + keep the name.
  { t: 'Yeraltı', tmdbId: 309328, titleOverride: 'Yeraltı' },
  { t: 'Gəncliyim eyvah', alias: 'Gençliğim Eyvah' },
  { t: 'Esrarengiz kasaba', alias: 'Twin Peaks' },
  { t: 'Breaking Bad' },
  { t: 'Rick and Morty' },
  { t: 'Suits' },
  { t: 'Kardeşlerim' },
  { t: 'Friends' },
  { t: 'Kurtlar Vadisi' },
  { t: 'Kurtlar Vadisi Pusu' },
  { t: 'Çernobil', alias: 'Chernobyl' },
  { t: 'Game of Thrones' },
  { t: 'Dark' },
  { t: 'La Casa de Papel', alias: 'Money Heist' },
  { t: 'Kiralık Aşk' },
  { t: 'Kertenkele' },
  { t: 'Loki' },
  { t: 'Alice in Borderland' },
  { t: 'Sex Education' },
  { t: 'Lucifer' },
  { t: 'Squid Game' },
  { t: 'Berlin' },
  { t: 'The 8 Show' },
  { t: 'Fallout' },
  { t: 'The Sandman' },
  { t: 'Dexter' },
  { t: 'How I Met Your Mother' },
  { t: 'The Sopranos' },
  { t: 'Daredevil (2015)', tmdbId: 61889 },       // original Netflix series
  { t: 'Daredevil: Born Again', tmdbId: 202555 },  // 2025 Disney+ revival
  { t: 'Euphoria' },
  { t: 'The Boys' },
  { t: 'The Last Kingdom' },
  { t: 'Kurtlar Vadisi Teror' },
  { t: 'A Knight of the Seven Kingdoms' },
  { t: 'Cobra Kai' },
  { t: 'Sherlock' },
  { t: 'Young Sherlock', conditional: true },   // import if a distinct show exists, else logged
  { t: 'Succession' },
  { t: 'The Wire' },
  { t: 'The Walking Dead' },
  { t: 'The Witcher' },
  { t: 'Narcos' },
  { t: 'Wednesday' },
  { t: 'Prison Break' },
  { t: 'Mr. Robot' },
  { t: 'House of Cards' },
  { t: 'House of the Dragon' },
  { t: 'Stranger Things' },
  { t: 'Young Sheldon' },
  { t: 'Happy Endings' },
  { t: 'High Potential' },
  { t: 'Pluribus' },
  { t: 'Teen Wolf' },
  { t: 'The 100' },
  { t: '13 Reasons Why' },
  { t: 'Emily in Paris' },
  { t: 'Lost' },
  { t: 'Peaky Blinders' },
  { t: 'Better Call Saul' },
  { t: 'You' },
  { t: 'Black Mirror' },
  { t: 'The Flash' },
  { t: 'Hannibal' },
  { t: 'From' },
  { t: 'Vikings' },
  { t: 'True Detective' },
  { t: 'The Mentalist' },
  { t: 'Lupin' },
  { t: 'Spider-Man Noir', conditional: true },  // may not exist as a TV show
  { t: 'Sex/Life' },
];

// Explicitly skipped (logged, never searched) per the request.
const SKIP_LIST = [
  { t: 'Milyarderler sığınağı', reason: 'cannot confidently identify — skipped per request' },
  { t: 'Alatava', reason: 'cannot confidently identify — skipped per request' },
  { t: 'Jasmine', reason: 'too ambiguous — skipped per request' },
  { t: 'Vetendas A', reason: 'cannot confidently identify — skipped per request' },
  { t: 'Harry Potter', reason: 'film franchise, already imported as films — not a series' },
  { t: 'Surekli dizi', reason: 'stray phrase, not a title — skipped per request' },
];

const SEEDED_CATEGORIES = new Set([
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama',
  'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance',
  'Science Fiction', 'Thriller', 'War', 'Western',
]);
// TMDB TV genres are compound/TV-only; map the resolvable ones onto seeded Categories.
const TV_GENRE_MAP = {
  'Action & Adventure': ['Action', 'Adventure'],
  'Sci-Fi & Fantasy': ['Science Fiction', 'Fantasy'],
  'War & Politics': ['War'],
  // Unmapped (no seeded equivalent): Kids, Reality, Soap, News, Talk -> logged.
};

const IMG = 'https://image.tmdb.org/t/p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tmdb(path, params = {}) {
  const qs = new URLSearchParams({ ...params, api_key: KEY });
  const cacheKey = (path + '?' + new URLSearchParams(params).toString()).replace(/[^\w.-]+/g, '_');
  const cacheFile = join(CACHE_DIR, cacheKey + '.json');
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8'));
  const url = `https://api.themoviedb.org/3${path}?${qs}`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) { await sleep((Number(res.headers.get('retry-after') || 1)) * 1000 + 250); continue; }
    if (res.status === 404) return null;
    if (!res.ok) { if (attempt < 3) { await sleep(500 * (attempt + 1)); continue; } throw new Error(`TMDB ${res.status} for ${path}`); }
    const json = await res.json();
    writeFileSync(cacheFile, JSON.stringify(json));
    await sleep(30);
    return json;
  }
}

const esc = (s) => String(s).replace(/'/g, "''");
const nstr = (s) => (s == null || String(s).trim() === '' ? 'NULL' : `N'${esc(s)}'`);
const charName = (s) => (s == null || String(s).trim() === '' ? "N'Unknown'" : `N'${esc(s)}'`);
const num = (n) => (n == null || Number.isNaN(Number(n)) ? 'NULL' : String(n));
const dt = (d) => `'${d}T00:00:00'`;

function countryExpr(details) {
  const code = details.production_countries?.[0]?.iso_3166_1 || details.origin_country?.[0];
  const us = `(SELECT TOP 1 Id FROM Countries WHERE Code = N'US')`;
  return code ? `COALESCE((SELECT TOP 1 Id FROM Countries WHERE Code = ${nstr(code)}), ${us})` : us;
}
function trailerUrl(details) {
  const vids = details.videos?.results || [];
  const pick = vids.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
               vids.find((v) => v.site === 'YouTube' && v.type === 'Trailer');
  return pick ? `https://youtube.com/watch?v=${pick.key}` : null;
}

async function searchTv(entry) {
  if (entry.tmdbId) return entry.tmdbId;
  const data = await tmdb('/search/tv', { include_adult: 'false', language: 'en-US', query: entry.alias || entry.t });
  return data?.results?.[0]?.id ?? null;
}

const actors = new Map();
const personCache = new Map();
const seriesBlocks = [];
const misses = [];
const warnings = [];
const skips = [...SKIP_LIST];
const unmappedGenres = new Set();
const usedIds = new Map();
let totalSeasons = 0, totalEpisodes = 0;

async function getPerson(id) {
  if (personCache.has(id)) return personCache.get(id);
  const p = await tmdb(`/person/${id}`, { language: 'en-US' });
  personCache.set(id, p);
  return p;
}
async function ensureActor(m) {
  if (actors.has(m.id)) return;
  let bio = null, dob = null, dod = null;
  try { const p = await getPerson(m.id); if (p) { bio = p.biography || null; dob = p.birthday || null; dod = p.deathday || null; } } catch {}
  const gender = m.gender === 1 ? 1 : 0;
  const photo = m.profile_path ? `${IMG}/w342${m.profile_path}` : null;
  actors.set(m.id,
    `IF NOT EXISTS (SELECT 1 FROM Actors WHERE TmdbId = ${m.id})\n` +
    `INSERT INTO Actors (Id, FullName, PhotoUrl, Bio, DateOfBirth, DateOfDeath, CountryName, Gender, HasWonOscar, TmdbId, CreatedAt, UpdatedAt, IsDeleted)\n` +
    `VALUES ('${randomUUID()}', ${nstr(m.name)}, ${nstr(photo)}, ${nstr(bio)}, ${dob ? dt(dob) : 'NULL'}, ${dod ? dt(dod) : 'NULL'}, NULL, ${gender}, 0, ${m.id}, SYSUTCDATETIME(), NULL, 0);`);
}

async function processSeries(entry) {
  const id = await searchTv(entry);
  if (!id) { (entry.conditional ? skips : misses).push({ t: entry.t, reason: entry.conditional ? 'no distinct TMDB show found — skipped per request' : 'not found on TMDB' }); return; }
  if (usedIds.has(id)) { misses.push({ t: entry.t, reason: `resolved to the SAME show as "${usedIds.get(id).t}" (TMDB ${id})` }); return; }

  const d = await tmdb(`/tv/${id}`, { language: 'en-US', append_to_response: 'credits,videos' });
  if (!d) { misses.push({ t: entry.t, reason: `details 404 (id ${id})` }); return; }
  if (!d.first_air_date) { misses.push({ t: entry.t, reason: `found (id ${id}, "${d.name}") but no first_air_date — add manually` }); return; }
  usedIds.set(id, { t: entry.t, name: d.name });
  if (entry.conditional) warnings.push({ t: entry.t, reason: `resolved to "${d.name}" (${d.first_air_date.slice(0, 4)}, TMDB ${id}) — verify this is the intended show` });

  const poster = d.poster_path ? `${IMG}/w780${d.poster_path}` : null;
  const backdrop = d.backdrop_path ? `${IMG}/original${d.backdrop_path}` : null;

  const L = [];
  L.push(`-- ${d.name} (TMDB ${id})  [from list: "${entry.t}"]`);
  L.push(`IF NOT EXISTS (SELECT 1 FROM Series WHERE TmdbId = ${id})`);
  L.push(`INSERT INTO Series (Id, Title, Description, ReleaseDate, ImdbRating, PosterUrl, BackdropUrl, TrailerUrl, CountryId, ReelRating, ReelRatingCount, TmdbId, CreatedAt, UpdatedAt, IsDeleted)`);
  L.push(`VALUES ('${randomUUID()}', ${nstr(entry.titleOverride || d.name)}, ${nstr(d.overview)}, ${dt(d.first_air_date)}, ${num(d.vote_average)}, ${nstr(poster)}, ${nstr(backdrop)}, ${nstr(trailerUrl(d))}, ${countryExpr(d)}, 0, 0, ${id}, SYSUTCDATETIME(), NULL, 0);`);

  // Genres -> SeriesCategories (mapped; deduped per series)
  const targets = new Set();
  for (const g of d.genres || []) {
    const mapped = TV_GENRE_MAP[g.name] || (SEEDED_CATEGORIES.has(g.name) ? [g.name] : null);
    if (!mapped) { unmappedGenres.add(g.name); continue; }
    for (const name of mapped) targets.add(name);
  }
  for (const name of targets) {
    L.push(`IF EXISTS (SELECT 1 FROM Categories WHERE Name = ${nstr(name)}) AND NOT EXISTS (SELECT 1 FROM SeriesCategories WHERE SeriesId = (SELECT Id FROM Series WHERE TmdbId = ${id}) AND CategoryId = (SELECT Id FROM Categories WHERE Name = ${nstr(name)}))`);
    L.push(`INSERT INTO SeriesCategories (SeriesId, CategoryId) VALUES ((SELECT Id FROM Series WHERE TmdbId = ${id}), (SELECT Id FROM Categories WHERE Name = ${nstr(name)}));`);
  }

  // Cast -> Actors + SeriesCasts (top 15)
  const cast = (d.credits?.cast || []).slice(0, 15);
  for (let i = 0; i < cast.length; i++) {
    const m = cast[i];
    await ensureActor(m);
    L.push(`IF NOT EXISTS (SELECT 1 FROM SeriesCasts WHERE SeriesId = (SELECT Id FROM Series WHERE TmdbId = ${id}) AND ActorId = (SELECT Id FROM Actors WHERE TmdbId = ${m.id}))`);
    L.push(`INSERT INTO SeriesCasts (Id, SeriesId, ActorId, CharacterName, [Order], CreatedAt, UpdatedAt, IsDeleted) VALUES ('${randomUUID()}', (SELECT Id FROM Series WHERE TmdbId = ${id}), (SELECT Id FROM Actors WHERE TmdbId = ${m.id}), ${charName(m.character)}, ${i}, SYSUTCDATETIME(), NULL, 0);`);
  }

  // Seasons + episodes — every NUMBERED season with episodes. Season 0 (Specials) is
  // excluded: it's mostly recaps/featurettes and inflated counts badly (e.g. Twin Peaks +130).
  const seriesRef = `(SELECT Id FROM Series WHERE TmdbId = ${id})`;
  let sCount = 0, eCount = 0;
  for (const s of (d.seasons || [])) {
    if (s.season_number == null || s.season_number === 0 || (s.episode_count ?? 0) === 0) continue;
    const sd = await tmdb(`/tv/${id}/season/${s.season_number}`, { language: 'en-US' });
    const eps = sd?.episodes || [];
    if (!eps.length) continue;
    const seasonRef = `(SELECT Id FROM Seasons WHERE SeriesId = ${seriesRef} AND SeasonNumber = ${s.season_number})`;
    L.push(`-- Season ${s.season_number} (${eps.length} eps)`);
    L.push(`IF NOT EXISTS (SELECT 1 FROM Seasons WHERE SeriesId = ${seriesRef} AND SeasonNumber = ${s.season_number})`);
    L.push(`INSERT INTO Seasons (Id, SeasonNumber, SeriesId, CreatedAt, UpdatedAt, IsDeleted) VALUES ('${randomUUID()}', ${s.season_number}, ${seriesRef}, SYSUTCDATETIME(), NULL, 0);`);
    sCount++;
    for (const e of eps) {
      const title = e.name && e.name.trim() ? e.name : `Episode ${e.episode_number}`;
      L.push(`IF NOT EXISTS (SELECT 1 FROM Episodes WHERE SeasonId = ${seasonRef} AND EpisodeNumber = ${e.episode_number})`);
      L.push(`INSERT INTO Episodes (Id, EpisodeNumber, Title, DurationMinutes, VideoUrl, SeasonId, CreatedAt, UpdatedAt, IsDeleted) VALUES ('${randomUUID()}', ${e.episode_number}, ${nstr(title)}, ${num(e.runtime || 0)}, NULL, ${seasonRef}, SYSUTCDATETIME(), NULL, 0);`);
      eCount++;
    }
  }
  totalSeasons += sCount; totalEpisodes += eCount;

  seriesBlocks.push(L.join('\n'));
  console.log(`  ok: "${entry.t}" -> ${d.name} (${d.first_air_date.slice(0, 4)})  [${cast.length} cast, ${sCount} seasons, ${eCount} eps]`);
}

console.log(`Importing ${RAW_LIST.length} series from TMDB (+${SKIP_LIST.length} explicit skips)...`);
let done = 0;
for (const entry of RAW_LIST) {
  try { await processSeries(entry); }
  catch (e) { misses.push({ t: entry.t, reason: 'error: ' + e.message }); console.log(`  ERR: "${entry.t}" -> ${e.message}`); }
  if (++done % 10 === 0) console.log(`  ...${done}/${RAW_LIST.length}`);
}

const header =
  `-- ============================================================================\n` +
  `-- REEL reseed import — SERIES (auto-generated ${new Date().toISOString()}).\n` +
  `-- Series: ${seriesBlocks.length}   Seasons: ${totalSeasons}   Episodes: ${totalEpisodes}   Unique actors: ${actors.size}\n` +
  `-- Episode overview + air date are NOT stored (no such columns on Episode/Season).\n` +
  `-- Idempotent (IF NOT EXISTS on TmdbId / natural keys); run AFTER 02_cleanup.sql\n` +
  `-- (and can run alongside the films file — actors dedupe by TmdbId across both).\n` +
  `-- ============================================================================\n` +
  `SET NOCOUNT ON;\nSET XACT_ABORT ON;\n` +
  `-- Series/Actors have unique FILTERED indexes on TmdbId; QUOTED_IDENTIFIER OFF -> Msg 1934.\n` +
  `SET QUOTED_IDENTIFIER ON;\nSET ANSI_NULLS ON;\nBEGIN TRANSACTION;\n\n`;

let body = `-- ===================== ACTORS (deduped by TMDB person id) =====================\n`;
body += [...actors.values()].join('\n') + '\n\n';
body += `-- ===================== SERIES + genres + cast + seasons + episodes =====================\n`;
body += seriesBlocks.join('\n\n') + '\n\n';
const footer = `COMMIT TRANSACTION;\nPRINT 'Reseed series import complete: ${seriesBlocks.length} series, ${totalSeasons} seasons, ${totalEpisodes} episodes, ${actors.size} actors.';\n`;

writeFileSync(join(__dirname, 'reel_reseed_series.sql'), '﻿' + header + body + footer, 'utf8');

const fmt = (a) => (a.length ? a.map((m) => `- ${m.t}  =>  ${m.reason}`).join('\n') : '(none)');
writeFileSync(join(__dirname, 'reseed_misses_series.log'),
  `NOT FOUND — needs manual check (${misses.length}):\n${fmt(misses)}\n\n` +
  `SKIPPED per request (${skips.length}):\n${fmt(skips)}\n\n` +
  `IMPORTED BUT VERIFY (${warnings.length}):\n${fmt(warnings)}\n\n` +
  `Unmapped TV genres (no seeded Category; dropped): ${[...unmappedGenres].join(', ') || '(none)'}\n`, 'utf8');

console.log(`\nDONE. ${seriesBlocks.length} series, ${totalSeasons} seasons, ${totalEpisodes} episodes, ${actors.size} actors -> db-reseed/reel_reseed_series.sql`);
console.log(`Not found (${misses.length}), skipped (${skips.length}), verify (${warnings.length}) -> db-reseed/reseed_misses_series.log`);
if (misses.length) { console.log('\nNOT found:'); for (const m of misses) console.log(`  - ${m.t}: ${m.reason}`); }
if (warnings.length) { console.log('\nVerify:'); for (const m of warnings) console.log(`  - ${m.t}: ${m.reason}`); }
