/**
 * Live test for the "Movie of the Week" voted-state fix.
 *
 * Verifies that the voted/locked state is DB-backed (survives a backend restart)
 * rather than trusting local storage:
 *
 *   Phase 1 (before restart):  log in, read /mine/current, and if not yet voted
 *                              cast a vote for a candidate. Confirm /mine/current
 *                              now returns that vote.
 *   Phase 2 (after restart):   re-read /mine/current with a FRESH login and confirm
 *                              the same vote is still returned (proves it comes from
 *                              the DB, not a cache), then screenshot the /duel UI to
 *                              confirm the button shows "Voted" / disabled.
 *
 * Usage:
 *   REEL_USER=<username> REEL_PASS=<password> node scripts/test-weekly-vote.mjs phase1
 *   REEL_USER=<username> REEL_PASS=<password> node scripts/test-weekly-vote.mjs phase2
 */
import { chromium } from 'playwright';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'; // self-signed dev cert on :7048

const API = 'https://localhost:7048/api';
const APP = 'http://localhost:5173';
const USER = process.env.REEL_USER;
const PASS = process.env.REEL_PASS;
const phase = process.argv[2] ?? 'phase1';

if (!USER || !PASS) {
  console.error('Set REEL_USER and REEL_PASS env vars.');
  process.exit(1);
}

const j = (r) => r.text().then((t) => (t ? JSON.parse(t) : null));

async function login() {
  const r = await fetch(`${API}/Auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernameOrEmail: USER, password: PASS }),
  });
  if (!r.ok) throw new Error(`login failed: ${r.status} ${await r.text()}`);
  const auth = await r.json();
  return auth; // { accessToken, userId, username, email }
}

const authGet = (path, token) =>
  fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } });

async function myCurrentVote(token) {
  const r = await authGet('/WeeklyMovieVotes/mine/current', token);
  if (r.status === 404) throw new Error('endpoint /WeeklyMovieVotes/mine/current not found — backend not rebuilt/restarted?');
  if (!r.ok) throw new Error(`mine/current failed: ${r.status} ${await r.text()}`);
  return j(r); // vote dto or null
}

async function phase1() {
  const auth = await login();
  console.log(`✓ logged in as ${auth.username} (${auth.userId})`);

  let vote = await myCurrentVote(auth.accessToken);
  console.log('  /mine/current before:', vote ? `${vote.filmTitle} (${vote.filmId})` : 'null (not voted)');

  if (!vote) {
    const cr = await authGet(`/WeeklyMovieVotes/candidates?userId=${auth.userId}`, auth.accessToken);
    const candidates = await j(cr);
    if (!candidates?.length) {
      console.log('  ⚠ no candidates to vote on (user has no completed watches this week).');
      console.log('     Cannot auto-cast a vote — vote once in the UI first, then re-run phase1.');
      return;
    }
    const pick = candidates[0];
    console.log(`  casting vote for candidate: ${pick.title} (${pick.filmId})`);
    const vr = await fetch(`${API}/WeeklyMovieVotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.accessToken}` },
      body: JSON.stringify({ filmId: pick.filmId }),
    });
    console.log('  POST vote ->', vr.status);
    vote = await myCurrentVote(auth.accessToken);
    console.log('  /mine/current after vote:', vote ? `${vote.filmTitle} (${vote.filmId})` : 'null');
  }

  if (!vote) {
    console.log('\nRESULT: no vote recorded — nothing to verify across restart.');
    process.exit(2);
  }
  console.log(`\n✓ PHASE 1 OK — voted film is ${vote.filmTitle} (${vote.filmId}).`);
  console.log('  Now RESTART the backend, then run phase2 to confirm it persists.');
}

async function phase2() {
  // fresh login — no reused token/cache from before the restart
  const auth = await login();
  const vote = await myCurrentVote(auth.accessToken);
  console.log('/mine/current after restart:', vote ? `${vote.filmTitle} (${vote.filmId})` : 'null');
  if (!vote) {
    console.log('\n✗ FAIL — vote is gone after restart. (Was a vote actually cast in phase1?)');
    process.exit(1);
  }

  // UI check: inject the token the way the app persists it, open /duel, screenshot.
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1200 },
    deviceScaleFactor: 2,
    colorScheme: 'dark',
    ignoreHTTPSErrors: true,
  });
  const page = await ctx.newPage();
  const calls = [];
  page.on('response', (r) => {
    if (r.url().includes('WeeklyMovieVotes')) calls.push(`${r.status()} ${r.url().split('/api')[1]}`);
  });
  await page.goto(APP, { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => localStorage.setItem('reel.token', t), auth.accessToken);
  await page.goto(`${APP}/duel`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  // scroll the Movie of the Week section into view
  await page.getByText('Movie of the Week').scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'weekly-vote-after-restart.png', fullPage: true });

  const votedBtns = await page.getByRole('button', { name: /Voted/ }).count();
  console.log('\n=== WeeklyMovieVotes traffic ===');
  console.log([...new Set(calls)].join('\n') || '(none)');
  console.log(`\n"Voted ✓" buttons rendered: ${votedBtns}`);
  console.log('screenshot -> weekly-vote-after-restart.png');
  console.log(votedBtns > 0
    ? '\n✓ PHASE 2 OK — voted state restored from the backend after restart.'
    : '\n⚠ No "Voted" button found — check the screenshot (the voted film may not be a current candidate).');

  await browser.close();
}

await (phase === 'phase2' ? phase2() : phase1());
