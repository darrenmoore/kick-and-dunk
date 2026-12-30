import { expect, test } from '@playwright/test';

test('a volume and the picture are still as she left them after a reload, by keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const open = page.getByRole('button', { name: 'Settings' });
  const music = page.getByRole('slider', { name: 'Music' });
  const smooth = page.getByRole('button', { name: 'Fastest' });

  await page.goto('/?mute');
  await open.click();
  await expect(page.getByRole('slider', { name: 'Everything' })).toBeFocused();
  const before = Number(await music.inputValue());
  await page.keyboard.press('ArrowDown');
  await expect(music).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(music).toHaveValue(String(before - 1));
  await smooth.click();
  await expect(smooth).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(open).toBeVisible();

  await page.reload();
  await open.click();
  await expect(music).toHaveValue(String(before - 1));
  await expect(smooth).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('something stays chosen after a click beside the buttons, and Done closes the page', async ({ page }) => {
  await page.goto('/?mute&quality=low');
  const campaign = page.getByRole('button', { name: 'Campaign' });
  await expect(campaign).toHaveAttribute('data-chosen');
  await page.mouse.click(5, 300);
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Arcade' })).toHaveAttribute('data-chosen');
  await expect(campaign).not.toHaveAttribute('data-chosen');

  // What comes under the mouse by the second click is not pressed.
  await page.getByRole('button', { name: 'Settings' }).dblclick();
  await expect(page.getByRole('button', { name: 'No sound' })).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('region', { name: 'Settings' })).toHaveCount(0);
  await expect(campaign).toHaveAttribute('data-chosen');
});
