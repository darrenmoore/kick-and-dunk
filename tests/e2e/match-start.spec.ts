import { expect, gameTime, glimpse, type Page, realTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';
import type { Match } from '../../src/simulation/types.ts';

declare global { interface Window { waiting: { match: Match; mine: string }; pad(number: number, change: { button?: number; down?: boolean; stick?: number; away?: boolean }): void } }

const words = (page: Page) => page.getByRole('img', { name: 'Ready? Press any button!' });
const rest = (page: Page) => page.getByRole('heading', { name: 'Having a rest' });
const count = (page: Page) => page.getByRole('img', { name: '3', exact: true });
/** How the match stands, and what she does in it. */
const now = (page: Page) => page.evaluate(() => {
  const { match: { state }, mine } = window.waiting;
  const her = state.players.find(({ id }) => id === mine);
  return { tick: state.tick, phase: state.clock?.phase, charge: her?.charge, hasBall: her?.ball !== null };
});

async function open(page: Page, address: string, pads = 0) {
  await page.addInitScript((many) => {
    const all = Array.from({ length: many }, (_, index) => ({
      id: `Xbox pad ${index}`, index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }));
    const gone = new Set<number>();
    Object.defineProperty(navigator, 'getGamepads', { value: () => all.map((pad) => (gone.has(pad.index) ? null : pad)) });
    window.pad = (number, { button, down = false, stick, away }) => {
      if (button !== undefined) Object.assign(all[number]?.buttons[button] ?? {}, { pressed: down, value: Number(down) });
      if (stick !== undefined) Object.assign(all[number]?.axes ?? [], [stick, 0]);
      if (away !== undefined) void (away ? gone.add(number) : gone.delete(number));
    };
  }, pads);
  // The only way in to the match of the real page.
  await page.route('**/src/game/play.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('const stepper =', 'window.waiting = { match, mine }; const stepper =') });
  });
  await page.goto(`/?play&mute&quality=low&seed=1&assist=0&${address}`);
}
/** Longer than two pictures, or the game would not see it. */
async function tapPad(page: Page, pad: number, button: number) {
  for (const down of [true, false]) {
    await page.evaluate(([number, which, isDown]) => window.pad(number, { button: which, down: isDown }), [pad, button, down] as const);
    await gameTime(page, 150);
  }
}

test('nothing begins until somebody presses, then comes the count, and that press does nothing else', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '');
  // The look round is over in a moment when time goes faster, and then nobody has seen it.
  await realTime(page, async () => {
    await expect(page.locator('.picture')).toHaveAttribute('data-moment', 'kick-off', { timeout: 30_000 });
    await expect(page.locator('.wipe')).toHaveCount(0);
    // Again and again, as she does, for longer than it is quiet afterwards: that skips the look round, and no more.
    for (let tap = 0; tap < 6; tap++) {
      await page.keyboard.press('KeyX');
      await gameTime(page, 250);
    }
    await expect(words(page)).toBeVisible();
  });
  // Longer than the count, and until it has asked once more.
  await expect.poll(() => words(page).evaluate((element) => element.getAnimations().length), { timeout: 5000 }).toBe(0);
  await expect.poll(() => words(page).evaluate((element) => element.getAnimations().length), { timeout: 15_000, intervals: [25] }).toBeGreaterThan(0);
  expect((await now(page)).tick).toBe(0);
  await expect(count(page)).toHaveCount(0);

  // Louder is not a start.
  await page.keyboard.press('AudioVolumeUp');
  await gameTime(page, 500);
  expect((await now(page)).tick).toBe(0);

  await realTime(page, async () => {
    await page.keyboard.down('KeyX');
    await expect(words(page)).toBeHidden();
    await expect(count(page)).toBeVisible();
    expect((await now(page)).phase).toBe('kick-off');
  });
  // Still held when play begins.
  await expect.poll(async () => (await now(page)).phase, { timeout: 10_000, intervals: [50] }).toBe('play');
  await gameTime(page, 400);
  expect(await now(page)).toMatchObject({ charge: 0, hasBall: true });
  await page.keyboard.up('KeyX');
  await page.keyboard.down('KeyX');
  await expect.poll(async () => (await now(page)).charge, { timeout: 2000, intervals: [30] }).toBeGreaterThan(0);
});

test('a pause while it waits is no start, and Carry on goes back to waiting', async ({ page }) => {
  await open(page, '');
  await expect(words(page)).toBeVisible({ timeout: 40_000 });
  await page.keyboard.press('Escape');
  await expect(rest(page)).toBeVisible();
  await expect(words(page)).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(rest(page)).toHaveCount(0);
  await expect(words(page)).toBeVisible();
  await gameTime(page, 1500);
  expect((await now(page)).tick).toBe(0);
  // A tap on the picture is a press as well.
  await page.mouse.click(640, 500);
  await glimpse(count(page));
});

test('there is no look round in a calmer picture, and the match waits all the same', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('kick-and-dunk.settings', '{"calm":true}'));
  await open(page, '');
  await expect(words(page)).toBeVisible({ timeout: 40_000 });
  // It may not bounce, and the sound may be off, so the words fade for a moment.
  await expect.poll(() => words(page).evaluate((element) => Number(getComputedStyle(element).opacity)), { timeout: 5000 }).toBe(1);
  await expect.poll(() => words(page).evaluate((element) => Number(getComputedStyle(element).opacity)), { timeout: 15_000, intervals: [25] }).toBeLessThan(0.9);
  expect((await now(page)).tick).toBe(0);
  await pressToStart(page);
  await expect.poll(async () => (await now(page)).tick).toBeGreaterThan(0);
});

test('with nothing but a gamepad: its stick and its pause button do not start the match, and another button does', async ({ page }) => {
  await open(page, '', 1);
  await expect(words(page)).toBeVisible({ timeout: 40_000 });
  await page.evaluate(() => window.pad(0, { stick: 1 }));
  await gameTime(page, 1000);
  await page.evaluate(() => window.pad(0, { stick: 0 }));
  // The click inside each stick.
  await tapPad(page, 0, 10);
  await tapPad(page, 0, 11);
  await expect(words(page)).toBeVisible();
  expect((await now(page)).tick).toBe(0);
  await tapPad(page, 0, 9);
  await expect(rest(page)).toBeVisible();
  // At once it could still be somebody trying to shoot.
  await gameTime(page, 800);
  await tapPad(page, 0, 0);
  await expect(rest(page)).toHaveCount(0);
  await gameTime(page, 1000);
  expect((await now(page)).tick).toBe(0);
  await pressToStart(page, { press: () => tapPad(page, 0, 0) });
  await expect.poll(async () => (await now(page)).tick).toBeGreaterThan(0);
});

test('a controller that is pulled out while two people wait says whose it is, and the second of them can start', async ({ page }) => {
  await open(page, 'two=against', 1);
  // The first has the keyboard then, and the second the gamepad.
  await expect(words(page)).toBeVisible({ timeout: 40_000 });
  await page.evaluate(() => window.pad(0, { away: true }));
  await expect(page.getByRole('heading', { name: /press a button on your controller/ })).toBeVisible();
  await page.evaluate(() => window.pad(0, { away: false }));
  await expect(rest(page)).toBeVisible();
  await gameTime(page, 800);
  await tapPad(page, 0, 0);
  await expect(rest(page)).toHaveCount(0);
  await expect(words(page)).toBeVisible();
  expect((await now(page)).tick).toBe(0);
  await pressToStart(page, { press: () => tapPad(page, 0, 0) });
  await expect.poll(async () => (await now(page)).tick).toBeGreaterThan(0);
});

test('the pause button of a controller of neither of them stops the game as well, and does not start it', async ({ page }) => {
  await open(page, 'two=against', 2);
  await expect(words(page)).toBeVisible({ timeout: 40_000 });
  await tapPad(page, 1, 9);
  await expect(rest(page)).toBeVisible();
  await gameTime(page, 800);
  await tapPad(page, 1, 9);
  await expect(rest(page)).toHaveCount(0);
  await expect(words(page)).toBeVisible();
  expect((await now(page)).tick).toBe(0);
});
