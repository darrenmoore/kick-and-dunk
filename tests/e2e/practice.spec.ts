import { expect, gameTime, holdKey, type Page, realTime, test } from './test.ts';

function watchForErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

test('before the first match she is asked once whether she wants to learn, and one lesson goes from the title to three stars by keyboard', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchForErrors(page);
  await page.goto('/?mute&quality=low&seed=3');
  await page.evaluate(() => localStorage.removeItem('kick-and-dunk.training'));
  await page.reload();
  await page.getByRole('button', { name: 'Arcade' }).click();
  // Back is no answer, so she is asked again.
  await expect(page.getByRole('button', { name: 'Show me!' })).toBeFocused();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await expect(page.getByRole('button', { name: 'Show me!' })).toBeFocused();
  await page.keyboard.press('Enter');

  // What comes first is chosen already, on both pages. Flick it up is beside it, and needs one press.
  await expect(page.getByRole('button', { name: /^First steps/ })).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^Space Run faster/ })).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  const line = page.locator('.lesson-line');
  await expect(line).toContainText('Watch!', { timeout: 30_000 });
  const done = page.getByRole('region', { name: 'Well done' });
  for (const stars of ['0 of 3 stars', '1 of 3 stars', '2 of 3 stars']) {
    await expect(line).toContainText('Press');
    await expect(line.getByRole('img', { name: stars })).toBeVisible();
    await holdKey(page, 'c', 80);
    await expect(line).not.toContainText('Press');
  }
  await expect(done.getByRole('button', { name: 'Next: Pass' })).toBeFocused();
  await expect(done.getByRole('button', { name: 'Back' })).toBeVisible();

  // Back to all of them, where the stars still are after a reload, and nobody asks again.
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Flick it up 3 of 3 stars/ })).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.getByRole('button', { name: /^First steps.*3 of 15/ })).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /Flick it up 3 of 3 stars/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Space Run faster/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^First steps/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('somebody quick goes in and out of a group without waiting, and a double click counts as one', async ({ page }) => {
  await page.goto('/?mute&quality=low&seed=3&practice');
  const [tricks, first] = [page.getByRole('button', { name: /^Tricks/ }), page.getByRole('button', { name: /Rainbow Flick/ })];
  await expect(page.getByRole('button', { name: /^First steps/ })).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0, { timeout: 30_000 });
  await tricks.focus();
  // Before the page has finished growing or shrinking.
  await realTime(page, async () => {
    for (const key of ['Enter', 'Escape', 'Enter', 'Escape', 'Enter']) await page.keyboard.press(key);
    await expect(first).toBeFocused();
  });
  await page.keyboard.press('Escape');
  await expect(tricks).toBeFocused();

  // Under the mouse is something else by the second click: a lesson, and then the way out of Practice.
  await tricks.dblclick();
  await expect(first).toBeFocused();
  await gameTime(page, 700);
  await expect(page.getByRole('heading', { name: 'Tricks' })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).dblclick();
  await expect(tricks).toBeFocused();
  await gameTime(page, 700);
  await expect(page.getByRole('heading', { name: 'Practice' })).toBeVisible();
  await expect(page.locator('.was-here')).toHaveCount(0);
});

test('a PlayStation gamepad is enough for a lesson, with its own signs on every button, and for just playing and stopping again', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchForErrors(page);
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    Object.assign(window, { hold: (i: number, down: boolean) => Object.assign(buttons[i] ?? {}, { pressed: down, value: Number(down) }) });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{ id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 }] });
  });
  const tap = async (button: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([i, isDown]) => (window as unknown as { hold(i: number, down: boolean): void }).hold(Number(i), Boolean(isDown)), [button, down]);
      await gameTime(page, 100);
    }
  };
  const [CROSS, CIRCLE, SQUARE, OPTIONS] = [0, 1, 2, 9];
  // Opened with the keys on the cards, which change as soon as she takes the gamepad.
  await page.goto('/?mute&quality=low&seed=3&practice');
  await page.getByRole('button', { name: /^Tricks/ }).click({ timeout: 30_000 });
  const dodge = page.locator('.lesson-card', { hasText: 'Dodge' });
  await expect(dodge.locator('kbd')).toHaveText('C', { timeout: 30_000 });
  await expect(page.locator('.lesson-card:focus')).toBeVisible();
  await tap(13);
  await expect(dodge.getByRole('img', { name: 'Square' })).toBeVisible();
  await dodge.focus();
  await tap(CROSS);
  const line = page.locator('.lesson-line');
  for (let i = 0; i < 3; i++) {
    await expect(line).toContainText('Press', { timeout: 30_000 });
    await expect(line.getByRole('img', { name: 'Square' })).toBeVisible();
    await tap(SQUARE);
    await expect(line).not.toContainText('Press');
  }
  await expect(page.getByRole('button', { name: 'Next: Wall Run' })).toBeFocused();
  await tap(CIRCLE);

  // The first press goes back from the lesson to the tricks, and the second to everything there is.
  await expect(page.locator('.lesson-card:focus')).toBeVisible({ timeout: 30_000 });
  await tap(CIRCLE);
  await page.getByRole('button', { name: 'Just play' }).click({ timeout: 30_000 });
  await expect(page.locator('.hud .hints')).toBeVisible({ timeout: 30_000 });
  await expect(async () => {
    await tap(OPTIONS);
    await expect(page.getByRole('button', { name: 'Carry on' })).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Stop playing' }).focus();
  await tap(CROSS);
  await expect(page.getByRole('region', { name: 'Practice' })).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('How to play shows one picture after the other, with only the keys, and the last one leads to the first lessons', async ({ page }) => {
  const errors = watchForErrors(page);
  await page.goto('/?mute&quality=low&seed=3&practice');
  await expect(page.getByRole('button', { name: /^First steps/ })).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0, { timeout: 30_000 });
  const [how, next] = [page.getByRole('button', { name: 'How to play' }), page.getByRole('button', { name: 'Next' })];
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(key);
  await expect(how).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Score this way!' })).toBeVisible();
  await expect(next).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText('2 of 7')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('1 of 7')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(how).toBeFocused();

  await page.keyboard.press('Enter');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Try it!' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'First steps' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Run faster/ })).toBeFocused();
  expect(errors).toEqual([]);
});
