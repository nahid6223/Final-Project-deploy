import { chromium } from 'playwright';

const APP = 'http://localhost:5173';

// Unsigned JWT with the backend's full ClaimTypes URIs. The frontend route guard
// only checks presence/expiry/decodability (not the signature), so this renders
// the protected /groups pages. The PUBLIC Groups list/detail GETs return REAL data;
// members/posts are [Authorize] so they 401 (expected without a real login).
function fakeJwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const payload = {
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier': '14ecb86d-8fd6-4446-6d4a-08dee1c05f46',
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name': 'Nahid3',
    'http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress': 'nahid3@example.com',
    'http://schemas.microsoft.com/ws/2008/06/identity/claims/role': 'User',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(payload)}.sig`;
}

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
  ignoreHTTPSErrors: true,
});
const page = await ctx.newPage();
const calls = [];
page.on('response', (r) => {
  const u = r.url();
  if (u.includes('localhost:7048')) calls.push(`${r.status()} ${u.split('/api')[1] ?? u}`);
});

await page.goto(APP, { waitUntil: 'domcontentloaded' });
await page.evaluate((t) => localStorage.setItem('reel.token', t), fakeJwt());

await page.goto(`${APP}/groups`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.screenshot({ path: 'groups-list.png' });
console.log('shot -> groups-list.png');

// open the first group card → detail page
const card = page.locator('a[href^="/groups/"]').first();
if (await card.count()) {
  await card.click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'groups-detail.png', fullPage: true });
  console.log('shot -> groups-detail.png');
}

// open the create-group modal on the list page for a visual check
await page.goto(`${APP}/groups`, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
const createBtn = page.getByRole('button', { name: /Create Group/ }).first();
if (await createBtn.count()) {
  await createBtn.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'groups-create.png' });
  console.log('shot -> groups-create.png');
}

console.log('\n=== 7048 traffic ===');
console.log([...new Set(calls)].join('\n') || '(none)');
await browser.close();
