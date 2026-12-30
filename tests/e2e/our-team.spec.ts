import { expect, test } from '@playwright/test';

test('the tour asks once which team is hers, and it is hers everywhere after a reload', async ({ page }) => {
  test.setTimeout(100_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const asked = page.getByRole('region', { name: 'Which team is yours?' });
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const press = async (...keys: string[]) => { for (const key of keys) await page.keyboard.press(key); };

  await page.goto('/?mute&quality=low&seed=3');
  await page.evaluate(() => localStorage.removeItem('kick-and-dunk.arcade'));
  await page.reload();
  await page.getByRole('button', { name: 'Campaign' }).click();
  // Blue is chosen already.
  await expect(asked.getByRole('button', { name: 'Blue' })).toBeFocused({ timeout: 30_000 });
  await press('ArrowRight', 'ArrowRight', 'Enter');
  await expect(page.getByRole('button', { name: 'Our team: Thailand' })).toBeVisible({ timeout: 30_000 });
  await expect(asked).toHaveCount(0);

  // Nobody is at home in Thailand now, so the captain of the first team says hello.
  await expect(play).toBeFocused();
  await press('Enter');
  await expect(page.getByRole('region', { name: 'Hello from Thailand' })).toContainText('Flash', { timeout: 30_000 });
  await press('Escape');

  // It can be changed from the map with only the keys, and Back keeps it.
  await expect(play).toBeFocused({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Our team: Thailand' }).focus();
  await press('Enter');
  await expect(asked.getByRole('button', { name: 'Thailand' })).toBeFocused();
  await press('ArrowRight', 'Escape');
  await expect(page.getByRole('button', { name: 'Our team: Thailand' })).toBeFocused();

  await page.goto('/?mute&quality=low&arcade');
  await expect(page.getByRole('heading', { name: /^Mali against/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('button', { name: 'Our team: Thailand' })).toBeVisible();
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Campaign' }).click();
  await expect(play).toBeFocused({ timeout: 30_000 });
  await expect(asked).toHaveCount(0);
  expect(errors).toEqual([]);
});
