import { expect, test } from '@playwright/test';

test('she changes the view while playing and in Settings, and it is still hers after a reload', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  // A gamepad that is plugged in here would play along.
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  const label = page.locator('.view-label');
  const view = (name: string) => page.getByRole('button', { name, exact: true });

  await page.goto('/?play=practice&mute&quality=low&seed=1');
  await expect(page.getByText('Run faster')).toBeVisible({ timeout: 30_000 });
  // Presses from before the page is swept in do not count.
  await expect(page.locator('.wipe')).toHaveCount(0);
  await page.keyboard.press('1');
  await expect(label).toHaveText('Close');
  await expect(label).toHaveCSS('opacity', '1');
  await expect(label).toHaveCSS('opacity', '0');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(view('Close')).toHaveAttribute('aria-pressed', 'true');
  await view('Whole pitch').click();
  await expect(view('Close')).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.keyboard.press('1');
  await expect(label).toHaveText('Follow');

  // Nothing moves in a calmer picture, so there is nothing to choose, but what she liked is kept.
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Calmer picture' }).click();
  await expect(view('Follow')).toBeDisabled();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.keyboard.press('1');
  await expect(label).toHaveText('Calmer picture is on');
  await page.goto('/?mute');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(view('Follow')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('a look round the arena comes before the first kick-off, and any button skips it', async ({ page }) => {
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  const picture = page.locator('.picture');
  const [name, wipe] = [page.locator('.arena-name'), page.locator('.wipe')];
  await page.goto('/?play&mute&quality=low&seed=1');
  await expect(picture).toHaveAttribute('data-moment', 'kick-off', { timeout: 30_000 });
  await expect(name).toHaveCSS('opacity', '1');
  await expect(wipe).toHaveCount(0);
  // Not one of the keys of the game, but the one she has just pressed on Play.
  await page.keyboard.press('Enter');
  await expect(picture).toHaveAttribute('data-moment', '', { timeout: 700 });
  await expect(name).toHaveCSS('opacity', '0');
});

test('words that have gone do not come back after a pause', async ({ page }) => {
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  const moving = () => page.locator('.big-words').evaluate((words) =>
    words.getAnimations({ subtree: true }).filter(({ playState }) => playState !== 'finished').length);
  await page.goto('/?play=practice&mute&quality=low&seed=1');
  await expect(page.locator('.wipe')).toHaveCount(0, { timeout: 30_000 });
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('.hint', { hasText: 'Shoot' })).toBeVisible();
  await page.keyboard.press('KeyX');
  await page.keyboard.up('ArrowRight');
  await expect(page.getByRole('img', { name: /go+al!/i })).toBeVisible();
  expect(await moving()).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.waitForTimeout(400);
  expect(await moving()).toBe(0);
});
