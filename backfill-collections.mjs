/*
 * One-time backfill: populate Films.TmdbCollectionId / Films.CollectionName from TMDB's
 * `belongs_to_collection` for every film that has a TmdbId. Generates a reviewable,
 * idempotent .sql file (same convention as the original import scripts) — no direct DB writes.
 *
 * Run:  TMDB_KEY=<v3_api_key> node backfill-collections.mjs
 * Then: sqlcmd -S ".\SQLEXPRESS" -d MovieDB -E -i tmdb_collections_backfill.sql
 *
 * Idempotent: each UPDATE is guarded and only touches the collection columns, so re-running
 * is safe. Films with no collection are left untouched (NULL).
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const KEY = process.env.TMDB_KEY;
if (!KEY) { console.error('Set TMDB_KEY=<tmdb v3 api key>'); process.exit(1); }

const OUT = 'tmdb_collections_backfill.sql';
const sql = (s) => (s ?? '').replace(/'/g, "''"); // escape single quotes for N'...'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Pull the TmdbIds straight from the DB so the script always matches the catalog.
function getTmdbIds() {
  const out = execFileSync('sqlcmd', [
    '-S', '.\\SQLEXPRESS', '-d', 'MovieDB', '-E', '-h', '-1', '-W',
    '-Q', 'SET NOCOUNT ON; SELECT TmdbId FROM Films WHERE TmdbId IS NOT NULL ORDER BY TmdbId;',
  ], { encoding: 'utf8' });
  return out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^\d+$/.test(l)).map(Number);
}

const ids = getTmdbIds();
console.log(`Films with TmdbId: ${ids.length} (each needs one TMDB call)`);

const lines = [
  'SET QUOTED_IDENTIFIER ON;', 'SET XACT_ABORT ON;', 'BEGIN TRAN;',
];
let withCollection = 0, failed = 0;

for (let i = 0; i < ids.length; i++) {
  const id = ids[i];
  try {
    const res = await fetch(`https://api.themoviedb.org/3/movie/${id}?api_key=${KEY}`);
    if (!res.ok) { failed++; continue; }
    const data = await res.json();
    const col = data.belongs_to_collection;
    if (col && col.id) {
      withCollection++;
      lines.push(`UPDATE Films SET TmdbCollectionId = ${col.id}, CollectionName = N'${sql(col.name)}' WHERE TmdbId = ${id};`);
    }
  } catch { failed++; }
  if (i % 25 === 0) process.stdout.write(`  ${i}/${ids.length}\r`);
  await sleep(30); // gentle on TMDB
}

lines.push('COMMIT;');
writeFileSync(OUT, '﻿' + lines.join('\r\n') + '\r\n', 'utf8'); // UTF-8 BOM, per convention
console.log(`\nDone. ${withCollection} films belong to a collection, ${failed} failed lookups.`);
console.log(`Wrote ${OUT} — review, then apply with sqlcmd -i ${OUT}`);
