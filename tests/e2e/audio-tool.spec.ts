import { expect, test } from './test.ts';

// Sound cannot be hurried: it has a clock of its own.
test.use({ speed: 1 });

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
  await page.goto('/tools/audio/#music');
  const loudness = () => page.locator('#meter i').evaluate((light) => Number(light.style.getPropertyValue('--loud')));
  const track = (name: string) => page.getByRole('button', { name, exact: true });

  await track('Funky House').click();
  await expect.poll(loudness).toBeGreaterThan(0.05);
  await track('Techno Hype').click();
  await expect(track('Techno Hype')).toHaveAttribute('aria-pressed', 'true');
  await expect(track('Funky House')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(loudness).toBeGreaterThan(0.05);

  await page.getByRole('button', { name: 'Mute' }).click();
  await expect.poll(loudness).toBeLessThan(0.01);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Muted' })).toBeVisible();
});

test('tracks ticked for two places are both saved at once, and a place cannot be left without music', async ({ page }) => {
  await page.goto('/tools/audio/#music');
  const tick = (track: string, place: string) => page.getByRole('checkbox', { name: `${track} in ${place}` });
  const save = page.getByRole('button', { name: 'Save', exact: true });

  await tick('Raspberry Jam', 'Match music').check();
  await tick('Raspberry Jam', 'Menu music').check();
  await save.click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
  await expect(page.getByRole('button', { name: /not saved yet/ })).toHaveCount(0);

  await page.reload();
  await expect(tick('Raspberry Jam', 'Match music')).toBeChecked();
  await expect(tick('Raspberry Jam', 'Menu music')).toBeChecked();
  await expect(tick('Funky House', 'Match music')).toBeChecked();

  await tick('Raspberry Jam', 'Match music').uncheck();
  await tick('Funky House', 'Match music').uncheck();
  await expect(page.getByText('Tick at least one track for Match music')).toBeVisible();
  await expect(save).toHaveAttribute('aria-disabled', 'true');
});
