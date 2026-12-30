import { expect, gameTime, type Page, test } from './test.ts';

test('a changed key is remembered after a reload, and runs in the game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  const openButtons = async () => {
    for (const name of ['Settings', 'Controls', 'Change buttons']) await page.getByRole('button', { name }).click();
  };
  const right = page.getByRole('button', { name: /^Right/ });
  // The tuning panel says what the player is doing.
  const speed = async () => Number(/: run .*?([\d.]+) m\/s/.exec((await page.locator('pre').textContent()) ?? '')?.[1]);

  await page.goto('/?debug&mute&quality=low');
  await openButtons();
  await right.click();
  await page.keyboard.press('g');
  await expect(right).toHaveText('RightG');

  await page.reload();
  await openButtons();
  await expect(right).toHaveText('RightG');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Just play' }).click();

  await expect.poll(speed).toBe(0);
  await page.keyboard.down('ArrowRight');
  await gameTime(page, 600);
  expect(await speed()).toBe(0);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('g');
  await expect.poll(speed).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});

/** Two people in a match that stands still, on Controls. Whoever has no gamepad is on the keyboard. */
async function controlsForTwo(page: Page, isFirstOnPad: boolean) {
  await page.addInitScript((isFirstOnPad) => {
    const look = { number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: { ...look, name: 'Sky' }, p2: { ...look, name: 'Bo' } }));
    localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true},"p2":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["one","p2"]}');
    const pads = (isFirstOnPad ? [0, 1] : [0]).map((index) => ({
      id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)', index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }));
    Object.defineProperty(navigator, 'getGamepads', { value: () => pads });
    Object.assign(window, { hold: (pad: number, button: number, down: boolean) => Object.assign(pads[pad]?.buttons[button] ?? {}, { pressed: down }) });
  }, isFirstOnPad);
  const tap = async (pad: number, button: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([p, b, isDown]) => (window as unknown as { hold(pad: number, button: number, down: boolean): void }).hold(p, b, isDown), [pad, button, down] as const);
      await gameTime(page, 150);
    }
  };
  const press = [isFirstOnPad ? () => tap(0, 0) : () => page.keyboard.press('Enter'), () => tap(isFirstOnPad ? 1 : 0, 0)];
  await page.goto('/?mute&quality=low');
  for (const name of ['Arcade', '2 players']) await page.getByRole('button', { name }).click();
  for (const [i, answer] of press.entries()) {
    await answer();
    await expect(page.getByRole('group', { name: `Player ${i + 1}` })).toContainText('Pick your team');
  }
  for (const answer of press) await answer();
  await page.getByRole('button', { name: 'Play', exact: true }).click({ timeout: 30_000 });
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(settings).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await settings.click();
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  return tap;
}
const [CROSS, CIRCLE, R1, R2] = [0, 1, 5, 7];

test('the ring is always on something when L1 or R1 turns the tab of two people', async ({ page }) => {
  test.setTimeout(90_000);
  const tap = await controlsForTwo(page, false);
  const ring = page.locator('[data-chosen]');
  const isOn = (name: string) => page.locator('.whose [aria-current]').filter({ hasText: name });
  await expect(ring).toHaveText('Arrows + Z X C');
  await tap(0, R1);
  await expect(isOn('Bo')).toBeVisible();
  await expect(ring).toHaveText('Change buttons');
  await tap(0, R1);
  await expect(isOn('Sky')).toBeVisible();

  await page.getByRole('button', { name: 'Change buttons' }).click();
  await page.getByRole('button', { name: /^Shoot/ }).click();
  await page.keyboard.press('g');
  const putBack = page.getByRole('button', { name: 'Put it back' });
  await putBack.focus();
  await expect(ring).toHaveText('Put it back');
  await tap(0, R1);
  await expect(isOn('Bo')).toBeVisible();
  await expect(putBack).toBeHidden();
  await expect(ring).toHaveText(/^Change view/);
  await tap(0, CIRCLE);
  await tap(0, R1);
  await putBack.focus();
  await tap(0, R1);
  await expect(putBack).toBeHidden();
  await expect(ring).toHaveText('Change buttons');
});

test('while a new button is waited for, its own button keeps it, and the other person can stop it', async ({ page }) => {
  test.setTimeout(90_000);
  const tap = await controlsForTwo(page, true);
  const [pass, run] = [page.locator('#action-pass'), page.locator('#action-run')];
  const [message, changing] = [page.locator('.message'), page.locator('.changing')];
  await page.getByRole('button', { name: 'Change buttons' }).click();
  await run.focus();
  await tap(0, CROSS);
  await expect(message).toHaveText('Sky, press the new button for Run faster, or R1 R2 to keep it.');
  await tap(0, R1);
  await expect(changing).toHaveCount(0);
  await expect(run).toHaveText('Run fasterR1R2');
  await expect(page.getByRole('button', { name: 'Put it back' })).toBeHidden();

  // The first opens it for the second, and can still get out. It is one step: the page stays.
  await tap(0, R1);
  await pass.focus();
  await tap(0, CROSS);
  await expect(message).toContainText('Bo, press the new button for Pass / Tackle');
  await expect(message.locator('svg')).toHaveAttribute('aria-label', 'Cross');
  await tap(0, CROSS);
  await expect(changing).toHaveCount(1);
  await tap(0, CIRCLE);
  await expect(changing).toHaveCount(0);
  await expect(pass).toBeFocused();
  await tap(0, CROSS);
  await tap(1, R2);
  await expect(pass).toHaveText('Pass / TackleR2');
  await expect(message).toHaveText('Swapped! R2 was Run faster, so Run faster is now R1.');
});
