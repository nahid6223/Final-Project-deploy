// ============================================================================
// REEL production reseed — STEP 3: TMDB film importer
// ----------------------------------------------------------------------------
// Queries TMDB for the fixed film list below and generates an idempotent,
// reviewable SQL file (reel_reseed_films.sql) — it NEVER writes to a DB itself.
// Mirrors the prior import flow: dedup actors by TmdbId, per-person bio/photo/dob
// via /person, N'Unknown' for empty character names, UTF-8 BOM + single
// transaction with SET XACT_ABORT ON, all FKs resolved by subquery at run time.
//
// Field mapping (per request):
//   Title        <- TMDB title
//   Description  <- overview
//   ReleaseDate  <- release_date        (film SKIPPED + logged if TMDB has none)
//   Duration     <- runtime (0 if none)
//   ImdbRating   <- vote_average         (TMDB, not scraped IMDb)
//   Country      <- production_countries[0], matched by Code (COALESCE -> US)
//   Genres       <- genres[].name, matched against the 18 seeded Categories
//   PosterUrl    <- https://image.tmdb.org/t/p/w780{poster_path}
//   BackdropUrl  <- https://image.tmdb.org/t/p/original{backdrop_path}
//   TrailerUrl   <- first YouTube "Trailer" from /videos, else NULL (no fallback)
//   LogoUrl      <- NULL   (TMDB has no equivalent)
//   VideoUrl     <- NULL   (filled in manually later with Telegram links)
//
// Run:
//   TMDB_KEY=<your_v3_api_key> node db-reseed/03_import_films.mjs
// Output:
//   db-reseed/reel_reseed_films.sql   + db-reseed/reseed_misses.log
// ============================================================================
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const KEY = process.env.TMDB_KEY;
if (!KEY) {
  console.error('ERROR: set TMDB_KEY to your TMDB v3 API key. e.g.  TMDB_KEY=xxxx node db-reseed/03_import_films.mjs');
  process.exit(1);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const CACHE_DIR = join(__dirname, '.tmdb-cache');
if (!existsSync(CACHE_DIR)) mkdirSync(CACHE_DIR, { recursive: true });

// ---- The film list (exact order given). `alias` = better English search query
//      for AZ-translated titles; `year` disambiguates when the request gave one. ----
const RAW_LIST = [
  { t: 'Harry Potter və Fəlsəfə Daşı',                         alias: "Harry Potter and the Philosopher's Stone", year: 2001 },
  { t: 'Harry Potter və Sirlər Otağı',                         alias: 'Harry Potter and the Chamber of Secrets',  year: 2002 },
  { t: 'Harry Potter və Azkaban Məhbusu',                      alias: 'Harry Potter and the Prisoner of Azkaban', year: 2004 },
  { t: 'Harry Potter və Alov Qədəhi',                          alias: 'Harry Potter and the Goblet of Fire',      year: 2005 },
  { t: 'Harry Potter və Feniks Ordeni',                        alias: 'Harry Potter and the Order of the Phoenix',year: 2007 },
  { t: 'Harry Potter və Ölüm Yadigarları: 1-ci Hissə',         alias: 'Harry Potter and the Deathly Hallows: Part 1', year: 2010 },
  { t: 'Harry Potter və Ölüm Yadigarları: 2-ci Hissə',         alias: 'Harry Potter and the Deathly Hallows: Part 2', year: 2011 },
  { t: 'Avengers (2012)',                    alias: 'The Avengers', year: 2012 },
  { t: 'Avengers: Age of Ultron' },
  { t: 'Avengers: Infinity War' },
  { t: 'Avengers: Endgame' },
  { t: 'Avengers: Doomsday' },
  { t: 'Avengers: Secret Wars' },
  { t: 'Spider-Man: Homecoming' },
  { t: 'Spider-Man: Far From Home' },
  { t: 'Spider-Man: No Way Home' },
  { t: 'Spider-Man: Into the Spider-Verse' },
  { t: 'Spider-Man: Across the Spider-Verse' },
  { t: 'Spider-Man: Beyond the Spider-Verse' },
  { t: 'Guardians of the Galaxy (2014)', alias: 'Guardians of the Galaxy', year: 2014 },
  { t: 'Guardians of the Galaxy Vol. 2' },
  { t: 'Guardians of the Galaxy Vol. 3' },
  { t: 'Pirates of the Caribbean: The Curse of the Black Pearl' },
  { t: "Pirates of the Caribbean: Dead Man's Chest" },
  { t: "Pirates of the Caribbean: At World's End" },
  { t: 'Pirates of the Caribbean: On Stranger Tides' },
  { t: 'Pirates of the Caribbean: Dead Men Tell No Tales' },
  { t: 'Deadpool (2016)', alias: 'Deadpool', year: 2016 },
  { t: 'Deadpool 2' },
  { t: 'Deadpool & Wolverine' },
  { t: 'Mad Max (1979)', alias: 'Mad Max', year: 1979 },
  { t: 'Mad Max 2: The Road Warrior', alias: 'Mad Max 2', year: 1981 },
  { t: 'Mad Max Beyond Thunderdome', year: 1985 },
  { t: 'Mad Max: Fury Road', year: 2015 },
  { t: 'Furiosa: A Mad Max Saga' },
  { t: 'Iron Man (2008)', alias: 'Iron Man', year: 2008 },
  { t: 'Iron Man 2' },
  { t: 'Iron Man 3' },
  { t: 'Thor (2011)', alias: 'Thor', year: 2011 },
  { t: 'Thor: The Dark World' },
  { t: 'Thor: Ragnarok' },
  { t: 'Thor: Love and Thunder' },
  { t: 'Captain America: The First Avenger' },
  { t: 'Captain America: The Winter Soldier' },
  { t: 'Captain America: Civil War' },
  { t: 'Captain America: Brave New World' },
  { t: 'Shrek (2001)', alias: 'Shrek', year: 2001 },
  { t: 'Shrek 2' },
  { t: 'Shrek the Third' },
  { t: 'Shrek Forever After' },
  { t: 'Shrek 5' },
  { t: 'Kung Fu Panda (2008)', alias: 'Kung Fu Panda', year: 2008 },
  { t: 'Kung Fu Panda 2' },
  { t: 'Kung Fu Panda 3' },
  { t: 'Kung Fu Panda 4' },
  { t: 'Doctor Strange (2016)', alias: 'Doctor Strange', year: 2016 },
  { t: 'Doctor Strange in the Multiverse of Madness' },
  { t: 'Ant-Man (2015)', alias: 'Ant-Man', year: 2015 },
  { t: 'Ant-Man and the Wasp' },
  { t: 'Ant-Man and the Wasp: Quantumania' },
  { t: 'Suicide Squad (2016)', alias: 'Suicide Squad', year: 2016 },
  { t: 'The Suicide Squad', year: 2021 },
  { t: 'Venom (2018)', alias: 'Venom', year: 2018 },
  { t: 'Venom: Let There Be Carnage' },
  { t: 'Venom: The Last Dance' },
  { t: 'Fantastic Beasts and Where to Find Them' },
  { t: 'Fantastic Beasts: The Crimes of Grindelwald' },
  { t: 'Fantastic Beasts: The Secrets of Dumbledore' },
  { t: 'Black Panther (2018)', alias: 'Black Panther', year: 2018 },
  { t: 'Black Panther: Wakanda Forever' },
  { t: 'Captain Marvel (2019)', alias: 'Captain Marvel', year: 2019 },
  { t: 'The Marvels' },
  { t: 'Inside Out (2015)', alias: 'Inside Out', year: 2015 },
  { t: 'Inside Out 2' },
  { t: 'Zootopia (2016)', alias: 'Zootopia', year: 2016 },
  { t: 'Zootopia 2' },
  { t: 'The Babysitter (2017)', alias: 'The Babysitter', year: 2017 },
  { t: 'The Babysitter: Killer Queen' },
  // "Baskın" in the request = The Raid (2011 Indonesian, orig "Serbuan Maut"; TMDB
  // primary release date is 2012). Its sequel + the unrelated 2015 Turkish horror
  // "Baskın: Karabasan" (TMDB en-title "Baskin") are all pinned by id to avoid mismatches.
  { t: 'The Raid (2011)', tmdbId: 94329 },
  { t: 'The Raid 2 (2014)', tmdbId: 180299 },
  { t: 'Baskın: Karabasan (2015)', tmdbId: 334394, titleOverride: 'Baskın: Karabasan' },
  { t: '3391 Kilometre (2005)', alias: '3391 Kilometre', year: 2005 },
  { t: '0000 Kilometre' },
  { t: 'Batman Begins' },
  { t: 'The Dark Knight', year: 2008 },
  { t: 'The Dark Knight Rises' },
  { t: 'Inception' },
  { t: 'Fight Club' },
  { t: 'The Green Mile' },
  { t: '3 Idiots' },
  { t: 'Joker', year: 2019 },
  { t: 'Joker: Folie à Deux' },
  { t: 'Scarface', year: 1983 },
  { t: 'V for Vendetta' },
  { t: 'The Truman Show' },
  { t: 'Up', year: 2009 },
  { t: 'The Wolf of Wall Street' },
  { t: 'Catch Me If You Can' },
  { t: 'Big Hero 6' },
  { t: 'Ratatouille' },
  { t: 'The Pursuit of Happyness' },
  { t: 'Justice League', year: 2017 },
  { t: 'The Revenant' },
  { t: 'The Big Short' },
  { t: "The Devil's Advocate" },
  { t: 'The Social Network' },
  { t: 'The Secret Life of Walter Mitty' },
  { t: 'Kingdom of Heaven' },
  { t: 'Perfume: The Story of a Murderer' },
  { t: 'Who Am I', alias: 'Who Am I', year: 2014 },
  { t: 'Exam', year: 2009 },
  { t: 'Mutluluk Zamanı' },
  { t: 'The Great Wall' },
  { t: 'Boy 7' },
  { t: 'Kurtlar Vadisi: Gladio' },
  { t: 'Kurtlar Vadisi: Irak' },
];

// The 18 seeded Categories (English). TMDB movie genre names match these 1:1
// except "TV Movie" (unmapped -> its IF EXISTS guard simply links nothing).
const SEEDED_CATEGORIES = new Set([
  'Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama',
  'Family', 'Fantasy', 'History', 'Horror', 'Music', 'Mystery', 'Romance',
  'Science Fiction', 'Thriller', 'War', 'Western',
]);

const IMG = 'https://image.tmdb.org/t/p';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Cached TMDB GET (JSON) with 429 backoff. Cache key = path+query sans key. ----
async function tmdb(path, params = {}) {
  const qs = new URLSearchParams({ ...params, api_key: KEY });
  const cacheKey = (path + '?' + new URLSearchParams(params).toString()).replace(/[^\w.-]+/g, '_');
  const cacheFile = join(CACHE_DIR, cacheKey + '.json');
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, 'utf8'));

  const url = `https://api.themoviedb.org/3${path}?${qs}`;
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) {
      const wait = Number(res.headers.get('retry-after') || 1) * 1000 + 250;
      await sleep(wait);
      continue;
    }
    if (res.status === 404) return null;
    if (!res.ok) {
      if (attempt < 3) { await sleep(500 * (attempt + 1)); continue; }
      throw new Error(`TMDB ${res.status} for ${path}`);
    }
    const json = await res.json();
    writeFileSync(cacheFile, JSON.stringify(json));
    await sleep(30); // be polite
    return json;
  }
}

// ---- SQL literal helpers ----
const esc = (s) => String(s).replace(/'/g, "''");
const nstr = (s) => (s == null || String(s).trim() === '' ? 'NULL' : `N'${esc(s)}'`);
const charName = (s) => (s == null || String(s).trim() === '' ? "N'Unknown'" : `N'${esc(s)}'`);
const num = (n) => (n == null || Number.isNaN(Number(n)) ? 'NULL' : String(n));
const dt = (d) => `'${d}T00:00:00'`; // d = 'YYYY-MM-DD'

// ---- Build the country id expression: matched code COALESCE-d to US (non-null FK). ----
function countryExpr(details) {
  const code = details.production_countries?.[0]?.iso_3166_1;
  const usFallback = `(SELECT TOP 1 Id FROM Countries WHERE Code = N'US')`;
  if (!code) return usFallback;
  return `COALESCE((SELECT TOP 1 Id FROM Countries WHERE Code = ${nstr(code)}), ${usFallback})`;
}

function trailerUrl(details) {
  const vids = details.videos?.results || [];
  const pick =
    vids.find((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.official) ||
    vids.find((v) => v.site === 'YouTube' && v.type === 'Trailer');
  return pick ? `https://youtube.com/watch?v=${pick.key}` : null;
}

async function searchMovie(entry) {
  if (entry.tmdbId) return entry.tmdbId; // pinned id — skip fuzzy search
  const query = entry.alias || entry.t;
  const attempts = [];
  if (entry.year) attempts.push({ query, primary_release_year: String(entry.year) });
  attempts.push({ query }); // fallback without the year
  for (const params of attempts) {
    const data = await tmdb('/search/movie', { include_adult: 'false', language: 'en-US', ...params });
    const hit = data?.results?.[0];
    if (hit) return hit.id;
  }
  return null;
}

// ---- Main ----
const actors = new Map();       // tmdbId -> actor insert SQL (deduped)
const personCache = new Map();  // tmdbId -> person details
const filmBlocks = [];          // per-film SQL blocks
const misses = [];              // { title, reason }
const warnings = [];            // { title, reason } — imported but worth a look
const usedFilmIds = new Map();  // tmdbId -> { title, listTitle } (collision guard)

async function getPerson(id) {
  if (personCache.has(id)) return personCache.get(id);
  const p = await tmdb(`/person/${id}`, { language: 'en-US' });
  personCache.set(id, p);
  return p;
}

async function ensureActor(member) {
  if (actors.has(member.id)) return;
  let bio = null, dob = null, dod = null;
  try {
    const p = await getPerson(member.id);
    if (p) {
      bio = p.biography || null;
      dob = p.birthday || null;
      dod = p.deathday || null;
    }
  } catch { /* non-fatal: actor still inserted with name/photo only */ }
  const gender = member.gender === 1 ? 1 : 0; // matches existing data (female=1, else 0)
  const photo = member.profile_path ? `${IMG}/w342${member.profile_path}` : null;
  const sql =
    `IF NOT EXISTS (SELECT 1 FROM Actors WHERE TmdbId = ${member.id})\n` +
    `INSERT INTO Actors (Id, FullName, PhotoUrl, Bio, DateOfBirth, DateOfDeath, CountryName, Gender, HasWonOscar, TmdbId, CreatedAt, UpdatedAt, IsDeleted)\n` +
    `VALUES ('${randomUUID()}', ${nstr(member.name)}, ${nstr(photo)}, ${nstr(bio)}, ` +
    `${dob ? dt(dob) : 'NULL'}, ${dod ? dt(dod) : 'NULL'}, NULL, ${gender}, 0, ${member.id}, SYSUTCDATETIME(), NULL, 0);`;
  actors.set(member.id, sql);
}

async function processFilm(entry) {
  const id = await searchMovie(entry);
  if (!id) { misses.push({ title: entry.t, reason: 'not found on TMDB' }); return; }

  // Collision: an earlier list entry already resolved to this exact film. The idempotent
  // guard would silently skip the second insert, so surface it as a miss instead.
  if (usedFilmIds.has(id)) {
    const prev = usedFilmIds.get(id);
    misses.push({ title: entry.t, reason: `resolved to the SAME film as "${prev.listTitle}" (TMDB ${id}, "${prev.title}") — probably not a distinct movie; add manually if it exists` });
    return;
  }

  const d = await tmdb(`/movie/${id}`, { language: 'en-US', append_to_response: 'credits,videos' });
  if (!d) { misses.push({ title: entry.t, reason: `details 404 (id ${id})` }); return; }
  if (!d.release_date) { misses.push({ title: entry.t, reason: `found (id ${id}, "${d.title}") but TMDB has no release_date — add manually` }); return; }

  usedFilmIds.set(id, { title: d.title, listTitle: entry.t });

  // Year sanity: if the request pinned a year but TMDB's match is >1yr off, import it
  // but flag it — the intended film may not be on TMDB at all.
  if (entry.year) {
    const got = Number(d.release_date.slice(0, 4));
    if (Math.abs(got - entry.year) > 1) {
      warnings.push({ title: entry.t, reason: `requested year ${entry.year} but matched "${d.title}" (${got}) — verify this is the right film` });
    }
  }

  const poster = d.poster_path ? `${IMG}/w780${d.poster_path}` : null;
  const backdrop = d.backdrop_path ? `${IMG}/original${d.backdrop_path}` : null;

  const lines = [];
  lines.push(`-- ${d.title} (TMDB ${id}${entry.year ? ', hint ' + entry.year : ''})  [from list: "${entry.t}"]`);
  lines.push(`IF NOT EXISTS (SELECT 1 FROM Films WHERE TmdbId = ${id})`);
  lines.push(`INSERT INTO Films (Id, Title, Description, ReleaseDate, DurationMinutes, ImdbRating, PosterUrl, TrailerUrl, VideoUrl, LogoUrl, BackdropUrl, CountryId, ReelRating, ReelRatingCount, TmdbId, CreatedAt, UpdatedAt, IsDeleted)`);
  lines.push(
    `VALUES ('${randomUUID()}', ${nstr(entry.titleOverride || d.title)}, ${nstr(d.overview)}, ${dt(d.release_date)}, ` +
    `${num(d.runtime || 0)}, ${num(d.vote_average)}, ${nstr(poster)}, ${nstr(trailerUrl(d))}, NULL, NULL, ` +
    `${nstr(backdrop)}, ${countryExpr(d)}, 0, 0, ${id}, SYSUTCDATETIME(), NULL, 0);`,
  );

  // Genres -> FilmCategories (guarded; unseeded genres like "TV Movie" link nothing)
  for (const g of d.genres || []) {
    if (!SEEDED_CATEGORIES.has(g.name)) continue;
    lines.push(
      `IF EXISTS (SELECT 1 FROM Categories WHERE Name = ${nstr(g.name)}) ` +
      `AND NOT EXISTS (SELECT 1 FROM FilmCategories WHERE FilmId = (SELECT Id FROM Films WHERE TmdbId = ${id}) AND CategoryId = (SELECT Id FROM Categories WHERE Name = ${nstr(g.name)}))`,
    );
    lines.push(
      `INSERT INTO FilmCategories (FilmId, CategoryId) ` +
      `VALUES ((SELECT Id FROM Films WHERE TmdbId = ${id}), (SELECT Id FROM Categories WHERE Name = ${nstr(g.name)}));`,
    );
  }

  // Cast -> Actors + FilmCasts (top 15 by billing order)
  const cast = (d.credits?.cast || []).slice(0, 15);
  for (let i = 0; i < cast.length; i++) {
    const m = cast[i];
    await ensureActor(m);
    lines.push(
      `IF NOT EXISTS (SELECT 1 FROM FilmCasts WHERE FilmId = (SELECT Id FROM Films WHERE TmdbId = ${id}) AND ActorId = (SELECT Id FROM Actors WHERE TmdbId = ${m.id}))`,
    );
    lines.push(
      `INSERT INTO FilmCasts (Id, FilmId, ActorId, CharacterName, [Order], CreatedAt, UpdatedAt, IsDeleted) ` +
      `VALUES ('${randomUUID()}', (SELECT Id FROM Films WHERE TmdbId = ${id}), (SELECT Id FROM Actors WHERE TmdbId = ${m.id}), ${charName(m.character)}, ${i}, SYSUTCDATETIME(), NULL, 0);`,
    );
  }

  filmBlocks.push(lines.join('\n'));
  console.log(`  ok: "${entry.t}" -> ${d.title} (${d.release_date?.slice(0, 4)})  [${cast.length} cast]`);
}

console.log(`Importing ${RAW_LIST.length} films from TMDB...`);
let done = 0;
for (const entry of RAW_LIST) {
  try {
    await processFilm(entry);
  } catch (e) {
    misses.push({ title: entry.t, reason: 'error: ' + e.message });
    console.log(`  ERR: "${entry.t}" -> ${e.message}`);
  }
  done++;
  if (done % 10 === 0) console.log(`  ...${done}/${RAW_LIST.length}`);
}

// ---- Emit SQL ----
const header =
  `-- ============================================================================\n` +
  `-- REEL reseed import (auto-generated ${new Date().toISOString()}).\n` +
  `-- Films: ${filmBlocks.length}   Unique actors: ${actors.size}   Misses: ${misses.length}\n` +
  `-- ImdbRating = TMDB vote_average (NOT scraped IMDb). LogoUrl/VideoUrl left NULL.\n` +
  `-- Idempotent (IF NOT EXISTS on TmdbId); run AFTER 02_cleanup.sql. Requires the\n` +
  `-- TmdbId columns + the 18-genre Category seed + the Country seed to be present.\n` +
  `-- ============================================================================\n` +
  `SET NOCOUNT ON;\nSET XACT_ABORT ON;\n` +
  `-- Required: Films/Actors have unique FILTERED indexes on TmdbId; inserting with\n` +
  `-- QUOTED_IDENTIFIER OFF (sqlcmd's default) fails with Msg 1934.\n` +
  `SET QUOTED_IDENTIFIER ON;\nSET ANSI_NULLS ON;\nBEGIN TRANSACTION;\n\n`;

let body = `-- ===================== ACTORS (deduped by TMDB person id) =====================\n`;
body += [...actors.values()].join('\n') + '\n\n';
body += `-- ===================== FILMS + genres + cast =====================\n`;
body += filmBlocks.join('\n\n') + '\n\n';

const footer = `COMMIT TRANSACTION;\nPRINT 'Reseed import complete: ${filmBlocks.length} films, ${actors.size} actors.';\n`;

// UTF-8 WITH BOM (matches the existing import files).
writeFileSync(join(__dirname, 'reel_reseed_films.sql'), '﻿' + header + body + footer, 'utf8');

const fmt = (arr) => (arr.length ? arr.map((m) => `- ${m.title}  =>  ${m.reason}`).join('\n') : '(none)');
writeFileSync(
  join(__dirname, 'reseed_misses.log'),
  `NOT IMPORTED — needs manual check (${misses.length}):\n${fmt(misses)}\n\n` +
  `IMPORTED BUT VERIFY (${warnings.length}):\n${fmt(warnings)}\n`,
  'utf8',
);

console.log(`\nDONE. ${filmBlocks.length} films, ${actors.size} actors -> db-reseed/reel_reseed_films.sql`);
console.log(`Not imported (${misses.length}) + verify (${warnings.length}) -> db-reseed/reseed_misses.log`);
if (misses.length) {
  console.log('\nNOT imported (manual check):');
  for (const m of misses) console.log(`  - ${m.title}: ${m.reason}`);
}
if (warnings.length) {
  console.log('\nImported but verify:');
  for (const m of warnings) console.log(`  - ${m.title}: ${m.reason}`);
}
