import { expect, gameTime, glimpse, holdKey, type Page, realTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';
import type { Match, MatchSetup } from '../../src/simulation/types.ts';

declare global { interface Window { played: { match: Match; setup: MatchSetup; mine: string } } }

/** A match with the last thing left to do: she stands in front of their goal with a full bar. `left` is seconds on the clock. */
async function aboutToScore(page: Page, left: number) {
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  // The only way in to the match of the real page.
  await page.route('**/src/game/play.ts*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace('const stepper =', 'window.played = { match, setup: recipe.setup, mine }; const stepper =') });
  });
  await page.goto('/?play&mute&quality=low&seed=3&assist=0&minutes=2');
  await pressToStart(page);
  await page.waitForFunction(() => window.played?.match.state.clock?.phase === 'play', null, { timeout: 40_000 });
  await page.evaluate(async (seconds) => {
    const scenes: typeof import('../../src/simulation/moves/scenes.ts') = await import('/src/simulation/moves/scenes.ts' as string);
    const { match, setup, mine } = window.played;
    scenes.arrange(match, setup, 'super-kick', { her: mine });
    for (const player of match.state.players) if (player.id !== mine) player.position.x = -Math.abs(player.position.x);
    if (match.state.clock) match.state.clock.seconds = seconds;
  }, left);
  await holdKey(page, 'KeyC', 80);
}
const now = (page: Page) => page.evaluate(() => {
  const { tick, score, clock } = window.played.match.state;
  return { tick, score: { ...score }, seconds: clock?.seconds };
});

test('a great goal is seen again while the match waits, a pause holds it, and any button skips it', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const picture = page.locator('.picture');
  const sign = page.locator('.replay-sign');
  await aboutToScore(page, 60);
  await glimpse(sign);
  await expect(picture).toHaveAttribute('data-moment', 'replay');
  const waiting = await now(page);
  expect(Object.values(waiting.score).sort()).toEqual([0, 1]);

  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Having a rest' })).toBeVisible();
  // Longer than all of it takes.
  await gameTime(page, 5000);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Having a rest' })).toHaveCount(0);
  await expect(sign).toBeVisible();
  expect(await now(page)).toEqual(waiting);

  // A press before the first picture after a pause still belongs to the pause, and a script can be that quick.
  await realTime(page, async () => {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await page.keyboard.press('KeyX');
    await expect(sign).toBeHidden({ timeout: 700 });
  });
  await expect.poll(async () => (await now(page)).tick).toBeGreaterThan(waiting.tick + 60);
  await expect(picture).toHaveAttribute('data-moment', '');
  // Playing again, and that goal counted once.
  await expect.poll(async () => (await now(page)).seconds).toBeLessThan(waiting.seconds ?? 0);
  expect((await now(page)).score).toEqual(waiting.score);
  expect(errors).toEqual([]);
});

test('a match that ends with a great goal ends after it has been seen again', async ({ page }) => {
  test.setTimeout(90_000);
  await aboutToScore(page, 0.4);
  await glimpse(page.locator('.replay-sign'));
  await glimpse(page.getByRole('img', { name: 'Full time!' }));
  await expect(page.locator('.replay-sign')).toBeHidden();
  await expect(page.getByRole('img', { name: /^You win/ })).toBeVisible({ timeout: 30_000 });
});
