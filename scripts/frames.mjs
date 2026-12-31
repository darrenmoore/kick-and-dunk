// node scripts/frames.mjs ["size=big&match=big-match"] [1920x1080] : how long one picture of a real match takes, in every arena, on High and on Low.
// The browser may draw as fast as it can, so that room to spare is seen too: 60 a second needs less than 16.7 ms. "Dots" is how many of its dots the game
// still draws, because it takes fewer by itself when it cannot keep up. "Loading" is from an empty browser; a match from Arcade takes about half of that.
// Needs the dev server, and is only right on a quiet computer. About two and a half minutes.
import { readdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from './graphics-card.mjs';
import { pressToStart } from './press-to-start.mjs';

const [extra = '', size = '1280x720'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const MEASURED_MS = 4000;
const arenas = readdirSync('content/arenas').map((file) => file.replace('.json', ''));
const browser = await chromium.launch({ args: [...GRAPHICS_CARD, '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  console.log(`${size} ${extra}\narena            quality  loading  middle  slow 1 in 20  dots`);
  for (const arena of arenas) for (const quality of ['high', 'low']) {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (error) => console.log('ERROR', error.message));
    const from = performance.now();
    await page.goto(`http://localhost:5280/?play&mute&seed=1&surprises=none&arena=${arena}&quality=${quality}&${extra}`);
    // Until the coloured bands have gone. After that the camera looks round the arena, which is no waiting.
    await page.locator('.picture').waitFor({ timeout: 60_000 });
    await page.locator('.wipe').waitFor({ state: 'detached', timeout: 60_000 });
    const loading = (performance.now() - from) / 1000;
    await pressToStart(page);
    // The count, and the words at the start.
    await page.waitForTimeout(6000);
    const { gaps, dots } = await page.evaluate((ms) => new Promise((done) => {
      const gaps = [];
      let last = performance.now();
      const end = last + ms;
      requestAnimationFrame(function next() {
        const now = performance.now();
        gaps.push(now - last);
        last = now;
        if (now < end) return requestAnimationFrame(next);
        const [canvas] = [...document.querySelectorAll('canvas')].sort((a, b) => b.width - a.width);
        done({ gaps: gaps.sort((a, b) => a - b), dots: canvas.width / canvas.clientWidth });
      });
    }), MEASURED_MS);
    const at = (share) => `${gaps[Math.floor(gaps.length * share)].toFixed(1)} ms`;
    console.log(`${arena.padEnd(16)} ${quality.padEnd(8)} ${`${loading.toFixed(1)} s`.padEnd(8)} ${at(0.5).padEnd(7)} ${at(0.95).padEnd(13)} ${dots.toFixed(2)}`);
    await page.close();
  }
} finally {
  await browser.close();
}
