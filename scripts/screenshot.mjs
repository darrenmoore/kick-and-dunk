// node scripts/screenshot.mjs <path or url> <name> [--size=1280x800] [--click=<selector>]... [--start] [--wait=<ms>] [--fps]
// Write the path without a leading slash: Git Bash turns /tools/ into a Windows folder.
// `--start` is for a match, which waits until somebody presses something. `--wait` counts from then.
// Saves temp/screenshots/<name>.png from the running dev server and prints any page errors.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from './graphics-card.mjs';
import { pressToStart } from './press-to-start.mjs';

const args = process.argv.slice(2);
const [page = '/', name = 'page'] = args.filter((arg) => !arg.startsWith('--'));
const option = (key) => args.filter((a) => a.startsWith(`--${key}=`)).map((a) => a.slice(key.length + 3));
const [width, height] = (option('size')[0] ?? '1280x800').split('x').map(Number);

const browser = await chromium.launch({ args: GRAPHICS_CARD });
try {
  const tab = await browser.newPage({ viewport: { width, height } });
  tab.setDefaultTimeout(10_000);
  let problems = 0;
  const report = (text) => {
    problems++;
    console.error(`page error: ${text}`);
  };
  tab.on('pageerror', (error) => report(error.message));
  tab.on('console', (message) => message.type() === 'error' && report(message.text()));
  await tab.goto(new URL(page, 'http://localhost:5280').href);
  if (args.includes('--start')) await pressToStart(tab);
  await tab.waitForTimeout(Number(option('wait')[0] ?? 800));
  for (const selector of option('click')) {
    await tab.click(selector);
    await tab.waitForTimeout(400);
  }
  mkdirSync('temp/screenshots', { recursive: true });
  await tab.screenshot({ path: `temp/screenshots/${name}.png` });
  console.log(`temp/screenshots/${name}.png`);
  if (args.includes('--fps')) {
    const fps = await tab.evaluate(() => new Promise((done) => {
      let frames = 0;
      const start = performance.now();
      requestAnimationFrame(function count(now) {
        frames++;
        if (now - start < 2000) requestAnimationFrame(count);
        else done(Math.round((frames * 1000) / (now - start)));
      });
    }));
    console.log(`${fps} frames a second (never more than the screen's 60)`);
  }
  if (problems) process.exitCode = 1;
} finally {
  await browser.close();
}
