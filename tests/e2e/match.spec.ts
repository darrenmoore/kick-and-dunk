import { expect, test } from '@playwright/test';

test('a match ends, Rematch starts again from nothing, and there is a way back to the menu', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const score = page.getByRole('status').filter({ hasText: 'Blue' });
  const result = page.getByRole('img', { name: /^(You win|Try again|So close)/ });
  const rematch = page.getByRole('button', { name: 'Rematch' });

  // She does nothing at all, so whoever scores first against her keeper wins it soon after time is up.
  // Without the quiet help, which would make them slower each time she loses.
  await page.goto('/?minutes=0.05&difficulty=hard&seed=8&assist=0&quality=low');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(score).toHaveText('Blue 0, Red 0');
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).not.toHaveAccessibleName(/Blue 0, Red 0/);
  await expect(score).toHaveCount(0);

  await expect(rematch).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(score).toHaveText('Blue 0, Red 0');
  await expect(result).toHaveCount(0);

  await expect(result).toBeVisible({ timeout: 60_000 });
  // Space is for running too, and she has not noticed yet that it is over. It is a rematch only after a rest.
  for (let tap = 0; tap < 15; tap++) {
    await page.keyboard.press('Space', { delay: 60 });
    await page.waitForTimeout(140);
  }
  await expect(rematch).toBeFocused();
  await page.waitForTimeout(1500);
  await expect(rematch).toBeEnabled();
  await page.keyboard.press('Space');
  await expect(score).toHaveText('Blue 0, Red 0');

  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(rematch).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('two quick presses of Arcade open one screen and two of Play start one match, and nothing else can be chosen meanwhile', async ({ page }) => {
  await page.goto('/?mute&quality=low&seed=1');
  const arcade = page.getByRole('button', { name: 'Arcade' });
  await arcade.dblclick();
  // By script, because it has to happen before the page is swept away.
  await page.getByRole('button', { name: 'Settings' }).evaluate((button: HTMLButtonElement) => button.click());
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.arcade-setup')).toHaveCount(1);
  await expect(arcade).toHaveCount(0);

  await play.dblclick();
  await expect(page.getByRole('status').filter({ hasText: 'Blue' }).first()).toBeAttached({ timeout: 30_000 });
  // Another one would come behind a wipe of its own.
  await page.waitForTimeout(3000);
  await expect(page.locator('.play')).toHaveCount(1);

  // Stopping it is back to where it was chosen.
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Having a rest' }).waitFor();
  await page.getByRole('button', { name: 'Stop playing' }).click();
  await expect(play).toBeFocused({ timeout: 30_000 });
});

test('Enter again during the sweep is straight on to the match she had last', async ({ page }) => {
  await page.goto('/?mute&quality=low&seed=1');
  await page.getByRole('button', { name: 'Arcade' }).press('Enter');
  await expect(page.locator('.wipe')).toBeAttached();
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'Blue' }).first()).toBeVisible({ timeout: 30_000 });
});

test('Space held down from running does not press the button of a card that opens', async ({ page }) => {
  await page.goto('/?play&mute&quality=low&seed=1');
  const rest = page.getByRole('heading', { name: 'Having a rest' });
  await expect(page.getByRole('status').filter({ hasText: 'Blue' }).first()).toBeVisible({ timeout: 30_000 });
  await page.keyboard.down('Space');
  await page.keyboard.press('Escape');
  await expect(rest).toBeVisible();
  // Down again without having been up is how a held key repeats.
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await page.waitForTimeout(500);
  await expect(rest).toBeVisible();
  await page.keyboard.press('Space');
  await expect(rest).toHaveCount(0);
});

for (const [width, height] of [[1920, 1080], [1024, 768]] as const) {
  test(`the Hype bar, the hints and the scores all have their own place at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?play&mute&quality=low&seed=1');
    const score = page.getByRole('status').filter({ hasText: 'Blue' }).first();
    await expect(score).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.hint').first()).toBeVisible();
    const boxes = await Promise.all([page.locator('.hype-bar'), page.locator('.hints'), score].map((thing) => thing.boundingBox()));
    boxes.forEach((one, i) => {
      if (!one) throw new Error(`Number ${i} is not to be seen`);
      expect(one.x).toBeGreaterThanOrEqual(0);
      expect(one.x + one.width).toBeLessThanOrEqual(width);
      expect(one.y + one.height).toBeLessThanOrEqual(height);
      for (const other of boxes.slice(i + 1)) {
        const apart = !other || one.x + one.width <= other.x || other.x + other.width <= one.x || one.y + one.height <= other.y || other.y + other.height <= one.y;
        expect(apart, `number ${i} lies on another`).toBe(true);
      }
    });
  });
}
