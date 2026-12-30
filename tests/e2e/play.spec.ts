import { expect, test } from '@playwright/test';

test('she can press Practice, run to the ball and score', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const score = page.getByRole('status').filter({ hasText: 'Blue' });

  await page.goto('/?seed=1');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Just play' }).click();
  await expect(score).toHaveText('Blue 0');

  await page.keyboard.down('ArrowRight');
  await expect(page.locator('.hint', { hasText: 'Shoot' })).toBeVisible();
  await page.keyboard.down('KeyX');
  await page.keyboard.up('KeyX');
  await page.keyboard.up('ArrowRight');

  await expect(page.getByRole('img', { name: /go+al!/i })).toBeVisible();
  await expect(score).toHaveText('Blue 1');
  expect(errors).toEqual([]);
});
