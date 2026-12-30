// node scripts/first-score.mjs ["quality=low&arena=pirate-cove"] [address of the dev server] : is the first goal or hoop of a match as smooth as the later ones?
// Plays the real game and puts the ball in, goal and hoop in turn. For each: the longest pictures of the next two and a half seconds, how long our own code took
// for one, and what was sent to the graphics card for the first time. Only believe it on a quiet computer. About a minute.
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from './graphics-card.mjs';
import { pressToStart } from './press-to-start.mjs';

const SCORES = 8;
const [extra = '', at = 'http://localhost:5280'] = process.argv.slice(2);
const browser = await chromium.launch({ args: GRAPHICS_CARD });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.log('ERROR', error.message));
  await page.addInitScript(() => {
    const sent = { shaders: 0, pictures: 0, shapes: 0 };
    const count = (name, what) => {
      const real = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function counted(...given) { sent[what]++; return real.apply(this, given); };
    };
    for (const [name, what] of [['linkProgram', 'shaders'], ['texImage2D', 'pictures'], ['texStorage2D', 'pictures'], ['createBuffer', 'shapes']]) count(name, what);
    const frames = [];
    const ask = window.requestAnimationFrame.bind(window);
    // All our drawing is in these calls, so this is the time our own code takes for a picture.
    let ours = 0;
    window.requestAnimationFrame = (work) => ask((now) => { const from = performance.now(); work(now); ours += performance.now() - from; });
    let last = performance.now();
    ask(function next(now) { frames.push({ now, gap: now - last, ours, ...sent }); ours = 0; last = now; ask(next); });
    window.measured = { frames };
  });
  // The only way in to the match of the real page.
  await page.route('**/src/game/play.ts*', async (route) => {
    const response = await route.fetch();
    const code = (await response.text()).replace('const stepper =', 'window.measured.match = match; window.measured.arena = arena; const stepper =');
    await route.fulfill({ response, body: code });
  });
  await page.goto(`${at}/?play&mute&seed=1&assist=0&minutes=5&${extra}`);
  await pressToStart(page);
  await page.waitForFunction(() => window.measured.match?.state.clock.phase === 'play', null, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  for (let i = 0; i < SCORES; i++) {
    const kind = i % 2 ? 'hoop' : 'goal';
    const report = await page.evaluate(async (kind) => {
      const { match: { state }, arena, frames } = window.measured;
      const total = () => Object.values(state.score).reduce((a, b) => a + b, 0);
      const until = async (isDone, seconds) => { const end = performance.now() + seconds * 1000; while (!isDone() && performance.now() < end) await new Promise((done) => setTimeout(done, 4)); return isDone(); };
      await until(() => state.clock.phase === 'play', 20);
      const before = total();
      const [ball] = state.balls;
      const line = arena.pitch.length / 2;
      for (let tries = 0; tries < 10 && total() === before; tries++) {
        const from = kind === 'goal' ? { x: line - 1.2, y: 0.5, z: 0 } : { x: line - arena.hoop.reach, y: arena.hoop.height + 0.7, z: 0 };
        for (const player of state.players) if (Math.hypot(player.position.x - from.x, player.position.z) < 4) player.position.x = 0;
        Object.assign(ball, { held: 'free', holder: null, live: true, position: from, velocity: kind === 'goal' ? { x: 14, y: 0, z: 0 } : { x: 0, y: -3, z: 0 } });
        await until(() => total() > before, 1);
      }
      if (total() === before) return 'did not go in';
      const start = performance.now();
      await new Promise((done) => setTimeout(done, 2500));
      const seen = frames.filter(({ now }) => now >= start - 60);
      const [first, last] = [seen[0], seen.at(-1)];
      const top = (key) => seen.map((each) => ({ ms: Math.round(each[key]), after: Math.round(each.now - start) })).sort((a, b) => b.ms - a.ms).slice(0, 3).map(({ ms, after }) => `${ms} at ${after}`).join(', ');
      return `longest pictures: ${top('gap')} | our code: ${top('ours')} | over 34 ms: ${seen.filter(({ gap }) => gap > 34).length} of ${seen.length} | new shaders ${last.shaders - first.shaders}, pictures ${last.pictures - first.pictures}, shapes ${last.shapes - first.shapes}`;
    }, kind);
    console.log(`${i + 1} ${kind}: ${report}`);
  }
} finally {
  await browser.close();
}
