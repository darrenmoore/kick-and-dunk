// node scripts/library-fps.mjs : frames a second with each graphic going round in the library's Game view.
// Needs the dev server. Takes about half a minute. Only believe it on a quiet computer: compare with "nothing".
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from './graphics-card.mjs';
const browser = await chromium.launch({ args: GRAPHICS_CARD });
try {
  const tab = await browser.newPage({ viewport: { width: 1672, height: 941 } });
  const count = () => tab.evaluate(() => new Promise((done) => { let n = 0; const s = performance.now();
    requestAnimationFrame(function f(t) { n++; if (t - s < 2600) requestAnimationFrame(f); else done(Math.round(n * 1000 / (t - s))); }); }));
  await tab.goto('http://localhost:5280/tools/library/#animations/idle?view=game');
  await tab.waitForTimeout(4500);
  await tab.evaluate(() => document.getElementById('loop').click());
  const go = async (label, hash) => { await tab.evaluate((h) => { location.hash = h; }, hash); await tab.waitForTimeout(400); console.log(label, await count()); };
  for (const [l, h] of [['nothing', 'animations/idle'], ['words', 'graphics/big-words'], ['combo', 'graphics/combo'], ['hype', 'graphics/hype-bar?pick=Full'], ['score', 'graphics/scoreboard'], ['all', 'graphics/everything'], ['nothing again', 'animations/idle']]) await go(l, h);
} finally { await browser.close(); }
