import { chromium } from 'playwright';

const url = process.argv[2] || 'http://localhost:5173/';
const out = process.argv[3] || 'showcase.png';
const mode = process.argv[4]; // 'full' | text to scroll into view | undefined

const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'dark',
});
const page = await ctx.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForSelector('h1');
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);

const fullPage = mode === 'full';
if (mode && mode !== 'full') {
  // scroll an element whose text matches `mode` into view, let whileInView fire
  await page.evaluate((needle) => {
    const el = [...document.querySelectorAll('h2,h3,p')].find((n) =>
      n.textContent?.toLowerCase().includes(needle.toLowerCase()),
    );
    el?.scrollIntoView({ block: 'center' });
  }, mode);
  await page.waitForTimeout(900);
}
await page.screenshot({ path: out, fullPage });
await browser.close();
console.log('shot ->', out);
