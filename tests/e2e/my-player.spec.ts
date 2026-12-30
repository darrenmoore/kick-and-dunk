import { expect, gameTime, type Page, test } from './test.ts';

const card = (page: Page, name: string) => page.locator('.my-player .choice').filter({ hasText: name }).first();
/** A picture that lost its canvas is not there, or is all one colour. */
const picturesOf = (page: Page) => page.locator('.my-player .choice img').evaluateAll((all) => all.filter((each) => each instanceof HTMLImageElement && each.complete && each.naturalWidth > 0).length);

test('she dresses her player up with only the keys, and plays as them after a reload', async ({ page }) => {
  test.setTimeout(100_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };

  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: /^Teams/ }).focus();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Look like Flash' })).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'That is me!' })).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Blue', exact: true })).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'Wolf' })).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('button', { name: 'That is us!' })).toBeFocused();
  await press('Enter');
  await expect(card(page, 'Ponytail')).toBeFocused({ timeout: 30_000 });

  // Up to the tabs, along to the hats, and to the last one.
  await press('ArrowUp', 'ArrowRight', 'ArrowDown');
  await expect(card(page, 'No hat')).toBeFocused();
  await press('ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight');
  await expect(card(page, 'Gold crown')).toBeFocused();
  await expect(card(page, 'No hat')).toHaveAttribute('aria-current', 'true');
  await press('Enter');
  await expect(card(page, 'Gold crown')).toHaveAttribute('aria-current', 'true');
  await expect(card(page, 'No hat')).not.toHaveAttribute('aria-current');

  const name = page.getByRole('textbox', { name: 'Name' });
  await name.focus();
  await press('Enter');
  await page.keyboard.type('Zoom');
  await press('Enter', 'ArrowRight');
  await expect(page.getByRole('button', { name: 'Number 7' })).toBeFocused();
  await press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Number 8' })).toBeFocused();
  await press('Escape');
  // Back among everybody, and then on the title.
  await expect(page.getByRole('button', { name: 'Flash FC', exact: true })).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0);
  await press('Escape');
  await expect(page.getByRole('button', { name: 'Teams', exact: true })).toBeVisible();
  await expect(page.locator('.playing')).toHaveText('Flash FC');

  await page.goto('/?mute&quality=low&arcade');
  await expect(page.getByRole('heading', { name: /^Flash FC against/ })).toBeVisible({ timeout: 30_000 });
  await page.goto('/?mute&quality=low&my-player');
  await expect(name).toHaveValue('Zoom', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Number 8' })).toBeVisible();
  await page.getByRole('button', { name: 'Hats' }).click();
  await expect(card(page, 'Gold crown')).toHaveAttribute('aria-current', 'true');
  expect(errors).toEqual([]);
});

test('a PlayStation gamepad is enough, and every picture is still there after opening it again and again', async ({ page }) => {
  test.setTimeout(100_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && /WebGL|Too many/i.test(message.text()) && errors.push(message.text()));
  await page.addInitScript(() => {
    const pad = {
      id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index: 0, connected: true, mapping: 'standard', timestamp: 0,
      axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.assign(window, { pad });
    navigator.getGamepads = () => [pad as unknown as Gamepad];
  });
  const push = async (button: number) => {
    for (const isDown of [true, false]) {
      await page.evaluate(([which = 0, down]) => { (window as unknown as { pad: { buttons: { pressed: boolean }[] } }).pad.buttons[which as number]!.pressed = Boolean(down); }, [button, isDown]);
      await gameTime(page, 70);
    }
  };
  const [CROSS, CIRCLE, L1, R1, UP, DOWN, LEFT, RIGHT] = [0, 1, 4, 5, 12, 13, 14, 15] as const;

  await page.goto('/?mute&quality=low&my-player');
  await expect(card(page, 'Ponytail')).toBeFocused({ timeout: 30_000 });
  await push(R1);
  await expect(card(page, 'No hat')).toBeFocused();
  await expect(page.locator('.my-player .cap').first()).toHaveText('L1');
  // Out of the cards at the side, and not to a tab, which would open.
  await push(LEFT);
  await expect(page.getByRole('button', { name: 'Turn right' })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Hats' })).toHaveAttribute('aria-current', 'true');
  await push(L1);
  await push(L1);
  // Round the end, to the last one.
  await expect(page.getByRole('button', { name: 'Hands and capes' })).toHaveAttribute('aria-current', 'true');
  await push(R1);

  // Past the edge of the hair there is more of it, and going back the same way leads to where she was.
  await expect(card(page, 'Ponytail')).toBeFocused();
  for (let i = 0; i < 4; i++) await push(RIGHT);
  await expect(card(page, 'Long plait')).toBeFocused();
  await expect(page.getByText('2 of 2')).toBeVisible();
  await expect(card(page, 'Ponytail')).toHaveCount(0);
  await push(LEFT);
  await expect(card(page, 'Dreads')).toBeFocused();
  for (let i = 0; i < 3; i++) await push(DOWN);
  await expect(card(page, 'Big curls')).toBeFocused();
  await push(CROSS);
  await expect(card(page, 'Big curls')).toHaveAttribute('aria-current', 'true');
  // What she has on is there at once when she comes back to it.
  await push(R1);
  await expect(card(page, 'No hat')).toBeFocused();
  await push(L1);
  await expect(card(page, 'Big curls')).toBeFocused();
  for (let i = 0; i < 3; i++) await push(UP);
  await expect(card(page, 'Dreads')).toBeFocused();
  for (let i = 0; i < 3; i++) await push(LEFT);
  await push(CROSS);
  await expect(card(page, 'Ponytail')).toHaveAttribute('aria-current', 'true');
  const luck = page.getByRole('button', { name: 'Surprise me!' });
  await luck.focus();
  // However often she presses it, Put back leads to how she was before the first one.
  const saved = () => page.evaluate(() => localStorage.getItem('kick-and-dunk.my-player'));
  for (let i = 0; i < 2; i++) {
    const last = await saved();
    await push(CROSS);
    await expect.poll(saved).not.toBe(last);
  }
  await expect(page.getByRole('button', { name: 'Put back' })).toBeVisible();
  await page.getByRole('button', { name: 'Put back' }).focus();
  await push(CROSS);
  await expect(luck).toBeFocused();
  await expect(card(page, 'Ponytail')).toHaveAttribute('aria-current', 'true');

  const her = page.getByRole('button', { name: 'Flash FC', exact: true });
  // Each time takes two or three 3D canvases, and a browser drops the oldest from the 17th on.
  for (let time = 0; time < 8; time++) {
    await push(CIRCLE);
    await expect(her).toBeFocused({ timeout: 30_000 });
    await expect(page.locator('.my-player')).toHaveCount(0);
    await her.click();
    await expect(card(page, 'Ponytail')).toBeFocused({ timeout: 30_000 });
  }
  await expect.poll(() => picturesOf(page)).toBe(await page.locator('.my-player .choice').count());
  expect(errors).toEqual([]);
});
