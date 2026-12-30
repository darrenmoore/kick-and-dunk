import { expect, gameTime, glimpse, test } from './test.ts';

test('she changes the view while playing and in Settings, and it is still hers after a reload', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  // A gamepad that is plugged in here would play along.
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  const label = page.locator('.view-label');
  const camera = page.getByRole('button', { name: /^Camera/ });
  const openPicture = async () => {
    for (const name of ['Settings', 'Picture']) await page.getByRole('button', { name, exact: true }).click();
  };
  const backToPause = async () => {
    for (let i = 0; i < 2; i++) await page.keyboard.press('Escape');
  };

  await page.goto('/?play=practice&mute&quality=low&seed=1');
  await expect(page.getByText('Run faster')).toBeVisible({ timeout: 30_000 });
  // Presses from before the page is swept in do not count.
  await expect(page.locator('.wipe')).toHaveCount(0);
  await page.keyboard.press('1');
  await expect(label).toHaveText('Close');
  await expect(label).toHaveCSS('opacity', '1');
  await expect(label).toHaveCSS('opacity', '0');

  await page.keyboard.press('Escape');
  await openPicture();
  await expect(camera).toHaveAccessibleName('Camera: Close');
  await camera.click();
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toHaveAttribute('aria-current', 'true');
  await page.getByRole('button', { name: 'Whole pitch' }).click();
  await expect(camera).toHaveAccessibleName('Camera: Whole pitch');
  await expect(camera).toBeFocused();
  await backToPause();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.keyboard.press('1');
  await expect(label).toHaveText('Follow');

  // Nothing moves in a calmer picture, so there is nothing to choose, but what she liked is kept.
  await page.keyboard.press('Escape');
  await openPicture();
  await page.getByRole('button', { name: 'Calmer picture', exact: true }).click();
  await expect(camera).toBeDisabled();
  await expect(camera).toContainText('Calmer picture is on');
  await backToPause();
  await page.getByRole('button', { name: 'Carry on' }).click();
  await page.keyboard.press('1');
  await expect(label).toHaveText('Calmer picture is on');
  await page.goto('/?mute');
  await openPicture();
  await page.getByRole('button', { name: 'Calmer picture', exact: true }).click();
  await expect(camera).toHaveAccessibleName('Camera: Follow');
  expect(errors).toEqual([]);
});

test.describe('in real time', () => {
  // All of it is over in a few seconds, and what counts is how quickly a press skips it.
  test.use({ speed: 1 });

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
  await glimpse(page.getByRole('img', { name: /go+al!/i }));
  expect(await moving()).toBeGreaterThan(0);
  await expect.poll(moving).toBe(0);

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await gameTime(page, 400);
  expect(await moving()).toBe(0);
});
