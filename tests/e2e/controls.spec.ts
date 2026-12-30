import { expect, test } from '@playwright/test';

test('a changed key is remembered after a reload, and runs in the game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  const controls = page.getByRole('button', { name: 'Controls' });
  const right = page.getByRole('button', { name: /^Right/ });
  // The tuning panel says what the player is doing.
  const speed = async () => Number(/: run .*?([\d.]+) m\/s/.exec((await page.locator('pre').textContent()) ?? '')?.[1]);

  await page.goto('/?debug&mute&quality=low');
  await controls.click();
  await right.click();
  await page.keyboard.press('g');
  await expect(right).toHaveText('RightG');

  await page.reload();
  await controls.click();
  await expect(right).toHaveText('RightG');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Just play' }).click();

  await expect.poll(speed).toBe(0);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  expect(await speed()).toBe(0);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.down('g');
  await expect.poll(speed).toBeGreaterThan(2);
  expect(errors).toEqual([]);
});
