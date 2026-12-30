// Every clip that can be filmed. A match clip: which match, from which step, for how many seconds of film.
import { existsSync, readFileSync } from 'node:fs';
import { BAR, bars, captions, wipes } from './film.mjs';
import { MOMENTS } from './places.mjs';

const LEAD = 120;
/**
 * A bit of a match that `search` found. `from` is the step it begins at; left out, it is where the search says. `glide` moves the camera slowly,
 * and `clean` takes everything away that is laid over the pitch.
 */
const match = (name, moment, seconds, { from, view = 'follow', hints = false, extra = '', css = '', glide, clean = false } = {}) => {
  const found = existsSync(`${MOMENTS}/${moment}.json`) ? JSON.parse(readFileSync(`${MOMENTS}/${moment}.json`, 'utf8')) : undefined;
  const fromTick = Math.round(from ?? found?.from ?? 0);
  return {
    name,
    url: `/tools/video/match.html?moment=${moment}&${found?.query}${extra}`,
    keep: { 'kick-and-dunk.settings': { quality: 'high', view } },
    // The sound goes on for the whole match before it, or a late moment would be silent.
    longest: Math.ceil(fromTick / 60 * 1.6) + 60,
    async act({ page, until, roll }) {
      if (!found) throw new Error(`${moment} is not in ${MOMENTS}: search again, and put what it finds in shots.mjs`);
      await until(() => window.film?.ready, { most: 90 });
      await page.addStyleTag({ content: `.hud .corner, .hud .view-label, .view-label, .tuning-open, .hud .super-tip${hints ? '' : ', .hud .hints'}${clean ? ', .hud, .picture > :not(canvas)' : ''} { visibility: hidden !important }${css}` });
      if (fromTick > LEAD) {
        // Big steps as far as possible: the match plays the same, and only the last two seconds are drawn as they will be filmed.
        await page.evaluate((to) => { window.film.to = to; }, fromTick - LEAD);
        await until(() => window.film.tick() >= window.film.to, { ms: 95, most: 120 });
      }
      await page.evaluate((to) => { window.film.to = to; }, fromTick);
      await until(() => window.film.tick() >= window.film.to);
      if (glide) await page.evaluate((how) => window.film.glide(how), { seconds, ...glide });
      await roll(seconds);
      const other = await page.evaluate(() => window.film.different());
      if (other) console.log(`${name}: ${other}. Search again`);
    },
  };
};
/** A page of the game itself. `ready` is something on that page, and `wait` how much of it goes by before filming. */
const HIDE = '.ending .choices, .ending .game-number, .game-number, .title.front > button, .title.front .more, .title.front nav, .title.front .message, .title.tour button, .title.tour .kind, .title.hello button, .title.arcade-setup button:not(.tile), .title.passport-screen button, .ending .result .panel, .ending .result .memory { opacity: 0 !important }';
const menu = (name, url, ready, wait, seconds, { css = '', each, before, keep = {} } = {}) => ({
  name, url,
  keep: { 'kick-and-dunk.settings': { quality: 'high' }, ...keep },
  async act(tools) {
    const { page, until, run, roll } = tools;
    await page.addStyleTag({ content: HIDE + css });
    // There, and the wipe in front of it gone again.
    await page.evaluate((wanted) => { window.isThere = () => !!document.querySelector(wanted) && !document.querySelector('.wipe') && !!document.querySelector('#game canvas'); }, ready);
    await until(() => window.isThere(), { most: 90 });
    await run(wait);
    await before?.(tools);
    await roll(seconds, each && ((t) => each(t, tools)));
  },
});
const pressAt = (...presses) => { const left = [...presses]; return async (t, { page }) => { while (left[0] && left[0][0] <= t) await page.keyboard.press(left.shift()[1]); }; };
/** What happens at which second of a clip, once each. */
const inTurn = (...things) => { const left = [...things]; return async (t, tools) => { while (left[0] && left[0][0] <= t) await left.shift()[1](tools); }; };
const press = (key) => ({ page }) => page.keyboard.press(key);
const click = (what) => ({ page }) => page.locator(what).first().click();
/** The first button of a controller that is not there, down or up. */
const pad = (pressed) => ({ page }) => page.evaluate((down) => {
  window.pads = [{ index: 0, id: 'DualShock 4 (Vendor: 054c)', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down && i === 0, touched: false, value: 0 })) }];
}, pressed);
/** From high above and further away than she ever sees it, coming slowly nearer. */
const country = (id, moment, turn) => match(`country-${id}`, moment, 3, { view: 'whole', clean: true, glide: { far: [1.16, 0.96], high: [1.05, 0.9], turn } });

export const shots = [
  match('opening', 'opening-396', 11, { from: 215, view: 'close' }),
  // The logo lands while the players are still on their way, so it is put there once more, to land in the picture.
  menu('title', '/', '.title.front', 0.5, 6, { before: ({ page }) => page.evaluate(() => { const logo = document.querySelector('.title.front > :first-child'); logo?.replaceWith(logo.cloneNode(true)); }) }),
  match('dunk', 'dunk-100', 7, { from: 365 }),
  // Each one lands on a beat.
  menu('pick', '/?arcade', '.arcade-setup', 1.2, 6, { css: '.title.arcade-setup .shelf button.card { opacity: 1 !important }', each: inTurn([0.1, ({ page }) => page.locator('.tile[data-part="people"]').focus()], [0.3, press('ArrowUp')], ...[1, 2, 3].map((n) => [0.45 + n * 0.9375, press('ArrowRight')])) }),
  // From one country to the next, as the plane flies.
  menu('globe', '/?campaign&at=final', '.title.tour', 0.3, 7.5, { each: inTurn(...[0, 1, 2, 3].map((n) => [0.5 + n * 1.6, press('ArrowLeft')])) }),
  country('thailand', 'thailand-31', [-7, 5]), country('japan', 'japan-57', [6, -6]), country('usa', 'usa-0', [-6, 6]), country('brazil', 'brazil-24', [7, -5]),
  menu('cup', '/?campaign=crowned&at=final', '.title', 0, 6),
  menu('arcade', '/?arcade', '.arcade-setup', 1.2, 6.5, { each: inTurn([0.3, ({ page }) => page.getByRole('button', { name: /surprise/i }).click()]) }),
  menu('join', '/?arcade', '.arcade-setup', 1.2, 5, { keep: { 'kick-and-dunk.arcade': { people: ['flash'], against: 'usa', place: 'skyline-court', kind: 'quick', level: 'medium' } }, each: inTurn([0.1, click('.friend')], [0.7, click('.way')], [1.65, press('KeyD')], [2.15, pad(true)], [2.35, pad(false)]) }),
  match('duel', 'duel-130', 8, { css: '.hud .hype-bar { visibility: hidden !important }' }),
  match('mega', 'mega-152', 7.5, { from: 1085, view: 'close' }),
  {
    name: 'overlay', url: '/tools/video/overlay.html', transparent: true,
    async act({ page, until, roll }) {
      await until(() => window.overlay?.ready);
      await page.evaluate((script) => window.overlay.begin(script), { captions, wipes });
      await roll(bars * BAR);
    },
  },
];
