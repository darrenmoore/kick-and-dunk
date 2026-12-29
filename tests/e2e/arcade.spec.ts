import { expect, type Page, test } from '@playwright/test';

/** What is said to somebody who cannot see the pictures, for each of the round buttons. */
const part = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}: `) });
const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });

function watchForErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

test('she sets up a match with the arrows and Enter only, and a rematch and the next day are the same one', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchForErrors(page);
  const result = page.getByRole('img', { name: /^(You win|Try again|So close)/ });
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };

  // Hard, because nobody plays for her: the sooner they score, the sooner it is over.
  await page.goto('/?mute&quality=low&minutes=0.05&difficulty=hard&seed=8&assist=0');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeFocused();
  await press('ArrowDown', 'Enter');
  await expect(play(page)).toBeFocused();

  // Up from Play is who she is, and up again are the others she can be.
  await press('ArrowUp');
  const [before, team] = [await part(page, 'You').getAttribute('aria-label'), await part(page, 'Against').getAttribute('aria-label')];
  await press('ArrowUp', 'ArrowRight', 'Enter');
  await expect(play(page)).toBeFocused();
  await expect(part(page, 'You')).not.toHaveAccessibleName(before ?? '');
  await press('ArrowUp', 'ArrowRight', 'ArrowUp', 'ArrowRight', 'Enter');
  await expect(part(page, 'Against')).not.toHaveAccessibleName(team ?? '');

  const labels = () => page.locator('.tile').evaluateAll((all) => all.map((each) => each.ariaLabel));
  const chosen = await labels();
  const theirs = (chosen[1] ?? '').replace('Against: ', '');
  const score = page.getByRole('status').filter({ hasText: 'Blue' });
  await press('Enter');
  await expect(score).toHaveText(`Blue 0, ${theirs} 0`, { timeout: 30_000 });
  await expect(result).toBeVisible({ timeout: 60_000 });
  const rematch = page.getByRole('button', { name: 'Rematch' });
  await expect(rematch).toBeEnabled();
  await press('Enter');
  await expect(score).toHaveText(`Blue 0, ${theirs} 0`, { timeout: 30_000 });

  // And from the end of it there is a way back to change something.
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(rematch).toBeEnabled();
  await press('ArrowRight', 'Enter');
  await expect(play(page)).toBeFocused();
  expect(await labels()).toEqual(chosen);

  await page.reload();
  await page.getByRole('button', { name: 'Arcade' }).click();
  await expect(play(page)).toBeFocused();
  expect(await labels()).toEqual(chosen);
  await press('Escape');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Surprise me changes whom, where and what, but not who she is or how hard, and Play is next', async ({ page }) => {
  const errors = watchForErrors(page);
  await page.goto('/?mute&quality=low&arcade');
  await expect(play(page)).toBeFocused();
  const names = async () => Promise.all(['You', 'How hard', 'Against', 'Where', 'Match'].map((name) => part(page, name).getAttribute('aria-label')));
  const before = await names();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(play(page)).toBeFocused();
  const after = await names();
  expect(after.slice(0, 2)).toEqual(before.slice(0, 2));
  for (const i of [2, 3, 4]) expect(after[i]).not.toBe(before[i]);
  expect(errors).toEqual([]);
});

test('a gamepad is enough, and what was saved badly is no trouble', async ({ page }) => {
  const errors = watchForErrors(page);
  await page.addInitScript(() => {
    localStorage.setItem('kick-and-dunk.arcade', '{"people":["nobody"],"against":"atlantis","place":7');
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Xbox pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    Object.assign(window, { hold: (i: number, down: boolean) => Object.assign(buttons[i] ?? {}, { pressed: down, value: Number(down) }) });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
  });
  const tap = async (button: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([i, isDown]) => (window as unknown as { hold(i: number, down: boolean): void }).hold(Number(i), Boolean(isDown)), [button, down]);
      await page.waitForTimeout(120);
    }
  };
  const [A, UP, RIGHT] = [0, 12, 15];
  await page.goto('/?mute&quality=low&arcade&seed=3');
  await expect(play(page)).toBeFocused();
  await tap(UP);
  await tap(RIGHT);
  await expect(part(page, 'Against')).toBeFocused();
  await tap(UP);
  await tap(RIGHT);
  await tap(A);
  await expect(play(page)).toBeFocused();
  await tap(A);
  await expect(page.getByRole('status').filter({ hasText: 'Blue 0' }).first()).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});
