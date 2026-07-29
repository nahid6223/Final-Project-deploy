import { chromium } from 'playwright';
import crypto from 'node:crypto';

const APP = 'http://localhost:5173';

// Launch with a REAL-browser autoplay policy so the test doesn't get a false pass
// from automation Chrome's permissive default. With this flag, only *muted*
// programmatic playVideo() is allowed — exactly what a normal browser enforces.
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=document-user-activation-required'],
});
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: 'dark',
  ignoreHTTPSErrors: true,
});
const page = await ctx.newPage();

await page.goto(APP, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(9000); // API load + player ready + past the dark intro

const iframes = await page.locator('iframe').count();
const muteBtn = await page.getByRole('button', { name: /Unmute trailer|Mute trailer/ }).count();
console.log('iframe(s) present:', iframes);
console.log('mute toggle present:', muteBtn > 0);

// motion check on the non-scrimmed top-right region — differing frames == playing
const clip = { x: 1180, y: 120, width: 240, height: 240 };
const hash = async () => crypto.createHash('md5').update(await page.screenshot({ clip })).digest('hex');
const h1 = await hash();
await page.waitForTimeout(2500);
const h2 = await hash();
await page.waitForTimeout(2500);
const h3 = await hash();
console.log('frame hashes:', h1.slice(0, 8), h2.slice(0, 8), h3.slice(0, 8));
console.log('TRAILER IS PLAYING under strict autoplay policy:', !(h1 === h2 && h2 === h3));

await page.screenshot({ path: 'hero-trailer.png' });
console.log('shot -> hero-trailer.png');
await browser.close();
