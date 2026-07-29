import { chromium } from 'playwright';

// Verifies the Group DETAIL UI (posts / reactions / comments) by mocking the
// [Authorize] sub-resources — the live backend rejects the unsigned test token
// with 401 (correct behaviour), so the authenticated view can't be shot live.
const APP = 'http://localhost:5173';
const G = '9d970d7d-715c-4933-6463-08dee1c0b863';
const ME = '14ecb86d-8fd6-4446-6d4a-08dee1c05f46'; // matches the injected token's nameid
const P1 = '11111111-1111-1111-1111-111111111111';
const P2 = '22222222-2222-2222-2222-222222222222';

function fakeJwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const p = {
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': ME,
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'Nahid3',
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'nahid3@example.com',
    'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': 'User',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(p)}.sig`;
}

const json = (route, body) =>
  route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
  ignoreHTTPSErrors: true,
});
const page = await ctx.newPage();

await page.route('**/localhost:7048/api/**', (route) => {
  const url = new URL(route.request().url());
  const path = url.pathname.replace(/^\/api/, '');

  if (path === `/Groups/${G}`)
    return json(route, {
      id: G, name: 'Horror', description: 'For fans of slow-burn dread and video-nasty classics.',
      iconUrl: null, createdByUserId: ME, createdByUsername: 'Nahid3', memberCount: 3,
      createdAt: '2026-07-20T12:00:00Z',
    });

  if (path === '/GroupMembers')
    return json(route, [
      { id: 'm1', groupId: G, userId: ME, username: 'Nahid3', profilePictureUrl: null, role: 2, joinedAt: '2026-07-20T12:00:00Z' },
      { id: 'm2', groupId: G, userId: 'u2', username: 'ScreamQueen', profilePictureUrl: null, role: 1, joinedAt: '2026-07-21T12:00:00Z' },
      { id: 'm3', groupId: G, userId: 'u3', username: 'GialloGuy', profilePictureUrl: null, role: 0, joinedAt: '2026-07-22T12:00:00Z' },
    ]);

  if (path === `/groups/${G}/posts`)
    return json(route, [
      { id: P1, groupId: G, userId: ME, username: 'Nahid3', profilePictureUrl: null,
        content: 'Just rewatched Hereditary — that dinner table scene still wrecks me. What’s the most upsetting horror you love?',
        mediaUrl: null, mediaType: null, commentCount: 2, reactionCount: 5, createdAt: '2026-07-29T09:00:00Z' },
      { id: P2, groupId: G, userId: 'u2', username: 'ScreamQueen', profilePictureUrl: null,
        content: 'Unpopular opinion: the original Suspiria soundtrack is scarier than the visuals.',
        mediaUrl: null, mediaType: null, commentCount: 0, reactionCount: 1, createdAt: '2026-07-29T07:30:00Z' },
    ]);

  if (path === `/posts/${P1}/reactions`)
    return json(route, { counts: { 0: 2, 1: 2, 3: 1 }, myReaction: 1 });
  if (path === `/posts/${P2}/reactions`)
    return json(route, { counts: { 2: 1 }, myReaction: null });

  if (path === `/posts/${P1}/comments`)
    return json(route, [
      { id: 'c1', groupPostId: P1, userId: 'u3', username: 'GialloGuy', profilePictureUrl: null,
        content: 'Martyrs. Nothing else comes close for me.', reactionCount: 1, createdAt: '2026-07-29T09:15:00Z' },
      { id: 'c2', groupPostId: P1, userId: 'u2', username: 'ScreamQueen', profilePictureUrl: null,
        content: 'The Witch lived in my head for weeks.', reactionCount: 0, createdAt: '2026-07-29T09:40:00Z' },
    ]);
  if (/\/comments$/.test(path)) return json(route, []);
  if (/\/reactions$/.test(path)) return json(route, { counts: {}, myReaction: null });

  return json(route, []); // safe default so nothing 401s → no logout redirect
});

await page.goto(APP, { waitUntil: 'domcontentloaded' });
await page.evaluate((t) => localStorage.setItem('reel.token', t), fakeJwt());

await page.goto(`${APP}/groups/${G}`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.screenshot({ path: 'groups-detail-mock.png' });
console.log('shot -> groups-detail-mock.png');

// expand comments on the first post + open the reaction picker
const commentBtn = page.getByRole('button', { name: /Comment/ }).first();
if (await commentBtn.count()) {
  await commentBtn.click();
  await page.waitForTimeout(700);
}
const reactBtn = page.getByRole('button', { name: /React|Love/ }).first();
if (await reactBtn.count()) {
  await reactBtn.click();
  await page.waitForTimeout(500);
}
await page.screenshot({ path: 'groups-detail-expanded.png', fullPage: true });
console.log('shot -> groups-detail-expanded.png');

await browser.close();
