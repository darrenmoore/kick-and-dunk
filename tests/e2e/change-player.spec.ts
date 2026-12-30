import { expect, test } from '@playwright/test';

test('whoever chose it in Settings can change player in a match, also after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const row = page.getByRole('group', { name: 'Change player' });
  const hint = page.locator('.hint.for-switch');

  await page.goto('/?mute');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(row.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  await row.getByRole('button', { name: 'Button' }).click();
  await expect(row.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'false');

  await page.goto('/?play&mute&quality=low&match=big-match&seed=5');
  // Only once somebody else has the ball: with it she passes instead.
  await expect(hint).toHaveText(/Change player/, { timeout: 40_000 });
  await page.keyboard.press('KeyV');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(row.getByRole('button', { name: 'Button' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('From the next match')).toBeVisible();
  expect(errors).toEqual([]);
});
