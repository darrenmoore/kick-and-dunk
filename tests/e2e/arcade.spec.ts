import { expect, gameTime, type Page, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

/** The card for one of the things that can be changed: it says what it is, and what is chosen. */
const part = (page: Page, name: string) => page.getByRole('button', { name: new RegExp(`^${name}: `) });
const play = (page: Page) => page.getByRole('button', { name: 'Play', exact: true });

function watchForErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

test('from the title to a match with the arrows and Enter only, and a rematch and the next day are the same one', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = watchForErrors(page);
  const result = page.getByRole('img', { name: /^(You win|Try again|So close)/ });
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };

  // Hard, because nobody plays for her: the sooner they score, the sooner it is over.
  await page.goto('/?mute&quality=low&minutes=0.05&difficulty=hard&seed=8&assist=0');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeFocused();
  await press('ArrowDown', 'Enter');
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused();
  await press('Enter');

  // Nobody is there yet, so she says who she is. The name is there already, and hers to change.
  await expect(page.getByRole('button', { name: 'Look like Flash' })).toBeFocused();
  await press('ArrowRight', 'Enter');
  await expect(page.getByRole('button', { name: 'That is me!' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ruby');
  await page.getByRole('textbox', { name: 'Name' }).focus();
  await press('Enter');
  await page.keyboard.type('Zoom');
  await press('Enter');
  await page.getByRole('button', { name: 'That is me!' }).focus();
  await press('Enter');
  // Then her team: its colours, its badge and its name, all of them chosen already.
  await expect(page.getByRole('button', { name: 'Blue', exact: true })).toBeFocused();
  await press('ArrowDown', 'Enter');
  await expect(page.getByRole('button', { name: 'Wolf' })).toBeFocused();
  await press('ArrowRight', 'ArrowRight', 'Enter');
  await expect(page.getByRole('button', { name: 'That is us!' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Zoom FC');
  await page.getByRole('textbox', { name: 'Name' }).focus();
  await press('Enter');
  await page.keyboard.type('Thunder Cats');
  await press('Enter');
  await page.getByRole('button', { name: 'That is us!' }).focus();
  await press('Enter');
  await expect(play(page)).toBeFocused({ timeout: 30_000 });
  await expect(page.getByRole('heading', { name: 'Thunder Cats against Red' })).toBeVisible();

  // Three cards and nothing else. A press opens what there is, and a press there keeps it.
  await expect(page.locator('.setting')).toHaveCount(3);
  for (const name of ['Where', 'Match', 'Against']) await expect(part(page, name)).toBeVisible();
  await press('ArrowUp');
  await expect(part(page, 'Match')).toBeFocused();
  await press('ArrowRight');
  const team = await part(page, 'Against').getAttribute('aria-label');
  await press('Enter', 'ArrowRight', 'Enter');
  await expect(part(page, 'Against')).toBeFocused();
  await expect(part(page, 'Against')).not.toHaveAccessibleName(team ?? '');

  // The rest is behind More, under Play. Only looking keeps nothing.
  await play(page).focus();
  await press('ArrowDown', 'Enter');
  await expect(part(page, 'How hard')).toBeFocused();
  const level = await part(page, 'How hard').getAttribute('aria-label');
  await press('Enter', 'ArrowRight', 'Escape');
  await expect(part(page, 'How hard')).toBeFocused();
  await expect(part(page, 'How hard')).toHaveAccessibleName(level ?? '');
  await press('ArrowRight', 'Enter');
  await expect(page.getByRole('region', { name: 'How big is the pitch?' }).getByRole('button', { name: 'Normal' })).toBeFocused();
  await press('ArrowRight', 'Enter');
  await expect(page.getByRole('button', { name: 'Pitch size: Big' })).toBeFocused();
  await press('Escape');
  await expect(page.getByRole('button', { name: 'More' })).toBeFocused();
  await press('ArrowUp');
  await expect(play(page)).toBeFocused();

  const labels = () => page.locator('.setting').evaluateAll((all) => all.map((each) => each.ariaLabel));
  const chosen = await labels();
  const theirs = (chosen.at(-1) ?? '').replace('Against: ', '');
  const score = page.getByRole('status').filter({ hasText: 'Thunder Cats' });
  await press('Enter');
  await expect(score).toHaveText(`Thunder Cats 0, ${theirs} 0`, { timeout: 30_000 });
  await pressToStart(page);
  await expect(result).toBeVisible({ timeout: 60_000 });
  const again = page.getByRole('button', { name: 'Again', exact: true });
  await expect(again).toBeEnabled();
  await press('ArrowRight', 'Enter');
  await expect(score).toHaveText(`Thunder Cats 0, ${theirs} 0`, { timeout: 30_000 });
  await pressToStart(page);

  // And from the end of it there is a way back to change something.
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(again).toBeEnabled();
  await press('Enter');
  await expect(play(page)).toBeFocused();
  expect(await labels()).toEqual(chosen);

  // The next day she is there, and it is one press for each question.
  await page.reload();
  await expect(page.locator('.playing')).toHaveText('Thunder Cats');
  await expect(page.getByRole('button', { name: 'Teams', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Arcade' }).focus();
  await press('Enter');
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Thunder Cats', exact: true })).toBeFocused();
  await press('Enter');
  await expect(play(page)).toBeFocused({ timeout: 30_000 });
  expect(await labels()).toEqual(chosen);
  // Back is one step at a time.
  await press('Escape');
  await expect(page.getByRole('button', { name: 'Thunder Cats', exact: true })).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0);
  await press('Escape');
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused();
  await press('Escape');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Surprise me changes whom, where and what, but not how hard, and Play is next', async ({ page }) => {
  const errors = watchForErrors(page);
  await page.goto('/?mute&quality=low&arcade');
  await expect(play(page)).toBeFocused({ timeout: 30_000 });
  const names = async (...all: string[]) => Promise.all(all.map((name) => part(page, name).getAttribute('aria-label')));
  const before = await names('Against', 'Where', 'Match');
  const more = page.getByRole('button', { name: 'More' });
  await more.click();
  const same = await names('How hard', 'Pitch size');
  await page.getByRole('button', { name: 'Surprise me!' }).click();
  await expect(page.locator('.machine')).toHaveCount(1);
  await expect(page.locator('.machine')).toHaveCount(0, { timeout: 10_000 });
  await expect(play(page)).toBeFocused();
  const after = await names('Against', 'Where', 'Match');
  for (const i of [0, 1, 2]) expect(after[i]).not.toBe(before[i]);
  await more.click();
  expect(await names('How hard', 'Pitch size')).toEqual(same);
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
      await gameTime(page, 120);
    }
  };
  const [A, UP, DOWN, RIGHT] = [0, 12, 13, 15];
  await page.goto('/?mute&quality=low&arcade&seed=3');
  await expect(play(page)).toBeFocused();
  await tap(UP);
  await tap(RIGHT);
  await expect(part(page, 'Against')).toBeFocused();
  await tap(A);
  // Back is a button on the gamepad too, and says which.
  await expect(page.getByRole('button', { name: 'Back' }).getByRole('img', { name: 'B' })).toBeVisible();
  await tap(RIGHT);
  await tap(A);
  await expect(part(page, 'Against')).toBeFocused();
  await tap(DOWN);
  await expect(play(page)).toBeFocused();
  await tap(A);
  await expect(page.getByRole('status').filter({ hasText: 'Blue 0' }).first()).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});
