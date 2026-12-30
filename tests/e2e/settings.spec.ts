import { expect, test } from './test.ts';

test('a volume and the picture are still as she left them after a reload, by keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const open = page.getByRole('button', { name: 'Settings' });
  const music = page.getByRole('slider', { name: 'Music' });
  const smooth = page.getByRole('button', { name: 'Fastest' });
  const door = (name: string) => page.getByRole('button', { name, exact: true });

  await page.goto('/?mute');
  await open.click();
  await expect(door('Sound')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('slider', { name: 'Everything' })).toBeFocused();
  const before = Number(await music.inputValue());
  await page.keyboard.press('ArrowDown');
  await expect(music).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(music).toHaveValue(String(before - 1));
  // One Escape is one step, and the ring is on what she came out of.
  await page.keyboard.press('Escape');
  await expect(door('Sound')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(door('Picture')).toBeFocused();
  await page.keyboard.press('Enter');
  await smooth.click();
  await expect(smooth).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(door('Picture')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();

  await page.reload();
  await open.click();
  await door('Sound').click();
  await expect(music).toHaveValue(String(before - 1));
  await page.keyboard.press('Escape');
  await door('Picture').click();
  await expect(smooth).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('something stays chosen after a click beside the buttons, and Back closes the page', async ({ page }) => {
  await page.goto('/?mute&quality=low');
  const campaign = page.getByRole('button', { name: 'Campaign' });
  await expect(campaign).toHaveAttribute('data-chosen');
  await page.mouse.click(5, 300);
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: 'Arcade' })).toHaveAttribute('data-chosen');
  await expect(campaign).not.toHaveAttribute('data-chosen');

  // What comes under the mouse by the second click is not pressed.
  const open = page.getByRole('button', { name: 'Settings' });
  await open.dblclick();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Settings' })).toHaveCount(0);
  await expect(open).toHaveAttribute('data-chosen');
});
