import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from '../../scripts/graphics-card.mjs';
const names = process.argv.length > 2 ? process.argv.slice(2) : ['penalty','goalie','hoops','bowling','trail','dunk','floor'];
const b = await chromium.launch({ args: GRAPHICS_CARD });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('ERR', e.message));
  for (const n of names) {
    await p.goto(`http://localhost:5280/temp/minigames/index.html?scene=${n}`);
    await p.waitForSelector('body[data-ready]', { timeout: 20000 }); await p.waitForTimeout(400);
    await p.screenshot({ path: `temp/minigames/out/${n}.png` });
    await p.evaluate(() => document.querySelector('#hud').remove());
    await p.screenshot({ path: `temp/minigames/out/${n}-bare.png` });
  }
  await p.goto('http://localhost:5280/temp/minigames/pick.html'); await p.waitForTimeout(600);
  await p.screenshot({ path: 'temp/minigames/out/pick.png' });
  await p.goto('http://localhost:5280/temp/minigames/pick.html?two'); await p.waitForTimeout(600);
  await p.screenshot({ path: 'temp/minigames/out/pick2.png' });
} finally { await b.close(); }
