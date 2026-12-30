import { expect, type Page, test } from './test.ts';

// Sound cannot be hurried: it has a clock of its own.
test.use({ speed: 1 });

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
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect.poll(sound).toBe('suspended');
  await page.getByRole('button', { name: 'Carry on' }).click();
  await expect.poll(sound).toBe('running');

  await pause.click();
  await page.getByRole('button', { name: 'Stop playing' }).click();
  await expect(page.getByRole('region', { name: 'Practice' })).toBeVisible();
  await expect.poll(sound).toBe('running');
});

test('music that is switched off in Settings is remembered, and switching it on is heard', async ({ page }) => {
  const [off, muted] = ['Music off', 'No sound'].map((name) => page.getByRole('button', { name }));
  const openSound = async () => {
    for (const name of ['Settings', 'Sound']) await page.getByRole('button', { name, exact: true }).click();
  };
  await page.goto('/?mute');
  await openSound();
  await off!.click();
  await muted!.click();
  await page.reload();
  await openSound();
  await expect(off!).toHaveAttribute('aria-pressed', 'true');
  await expect(muted!).toHaveAttribute('aria-pressed', 'true');
  await off!.click();
  await expect(off!).toHaveAttribute('aria-pressed', 'false');
  await expect(muted!).toHaveAttribute('aria-pressed', 'false');
});
