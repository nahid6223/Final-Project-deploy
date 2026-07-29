import { chromium } from 'playwright';

const base = 'http://localhost:5173';
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
  ignoreHTTPSErrors: true, // self-signed dev cert on :7048
});
const page = await ctx.newPage();

// surface failed API calls / images
const apiCalls = [];
page.on('response', (r) => {
  const u = r.url();
  if (u.includes('localhost:7048')) apiCalls.push(`${r.status()} ${u.replace('https://localhost:7048', '')}`);
});
page.on('requestfailed', (r) => {
  if (r.url().includes('7048') || r.url().includes('image.tmdb'))
    apiCalls.push(`FAILED ${r.url()}`);
});

async function tab(name, label, out) {
  if (label) {
    await page.getByRole('button', { name: label, exact: true }).click();
  }
  await page.waitForTimeout(1600); // let query + posters settle
  await page.screenshot({ path: out });
  console.log('shot ->', out);
}

await page.goto(`${base}/discover`, { waitUntil: 'networkidle' });
await page.waitForSelector('h1');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(1200);

await tab('movies', null, 'discover-movies.png');
await tab('series', 'Series', 'discover-series.png');
await tab('actors', 'Actors', 'discover-actors.png');

console.log('\n=== 7048 traffic ===');
console.log([...new Set(apiCalls)].join('\n') || '(none captured)');

await browser.close();
