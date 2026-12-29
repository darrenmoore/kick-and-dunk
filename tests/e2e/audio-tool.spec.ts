import { expect, test } from '@playwright/test';

test('a changed sound can be heard, and is the same after a reload', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
  const loudness = () => page.locator('#meter i').evaluate((light) => Number(light.style.getPropertyValue('--loud')));

  const pitch = page.getByRole('slider', { name: 'Pitch', exact: true });
  const arcade = page.getByRole('radio', { name: 'Arcade' });

  await page.goto('/tools/audio/');
  const kick = page.getByRole('button', { name: 'Kick', exact: true });
  await expect(kick).toBeVisible();
  expect(await loudness()).toBe(0);
  await kick.click();
  await expect.poll(loudness).toBeGreaterThan(0.05);

  await arcade.check();
  await pitch.fill('3');
  await expect(page.getByRole('button', { name: 'Kick, not saved yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();

  await page.reload();
  await expect(arcade).toBeChecked();
  await expect(pitch).toHaveValue('3');
  expect(problems).toEqual([]);
});

test('music keeps going when the track changes, and mute is remembered', async ({ page }) => {
  await page.goto('/tools/audio/');
  const loudness = () => page.locator('#meter i').evaluate((light) => Number(light.style.getPropertyValue('--loud')));
  const music = page.getByRole('button', { name: 'Music', exact: true });

  await page.getByRole('button', { name: 'Match music', exact: true }).click();
  await expect.poll(loudness).toBeGreaterThan(0.05);
  await page.getByRole('radio', { name: 'Techno Hype' }).check();
  await expect(music).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(loudness).toBeGreaterThan(0.05);

  await page.getByRole('button', { name: 'Mute' }).click();
  await expect.poll(loudness).toBeLessThan(0.01);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Muted' })).toBeVisible();
});
