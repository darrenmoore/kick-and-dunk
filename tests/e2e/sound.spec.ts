import { expect, type Page, test } from '@playwright/test';

/** Keeps hold of what the game makes its sound with, because nothing can be heard here. */
async function listen(page: Page) {
  await page.addInitScript(() => {
    const made: AudioContext[] = [];
    Object.assign(window, { made });
    window.AudioContext = class extends AudioContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        made.push(this);
      }
    };
  });
  return () => page.evaluate(() => {
    const { made } = window as unknown as { made: AudioContext[] };
    return made.map(({ state }) => state).join();
  });
}

test('a pause is silent, Settings can be heard, and the sound comes back', async ({ page }) => {
  const sound = await listen(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'Just play' }).click();
  const pause = page.getByRole('button', { name: 'Pause' });
  await expect(pause).toBeVisible();
  await expect.poll(sound).toBe('running');

  await pause.click();
  await expect.poll(sound).toBe('suspended');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect.poll(sound).toBe('running');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.poll(sound).toBe('suspended');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect.poll(sound).toBe('running');

  await pause.click();
  await page.getByRole('button', { name: 'Stop playing' }).click();
  await expect(page.getByRole('region', { name: 'Practice' })).toBeVisible();
  await expect.poll(sound).toBe('running');
});

test('the music button on the title is remembered', async ({ page }) => {
  await page.goto('/?mute');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeFocused();
  await page.getByRole('button', { name: 'Music off' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Music on' }).click();
  await expect(page.getByRole('button', { name: 'Music off' })).toBeVisible();
});
