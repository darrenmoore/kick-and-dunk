import { expect, test } from './test.ts';
import { GRAPHICS_CARD } from '../../scripts/graphics-card.mjs';

// Chrome's pretend microphone, which beeps once a second.
test.use({
  // Sound cannot be hurried, and neither can the pretend microphone.
  speed: 1,
  permissions: ['microphone'],
  launchOptions: { args: [...GRAPHICS_CARD, '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
});

test('a shout is recorded, kept, and still there after a reload', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
  const loudness = () => page.locator('#meter i').evaluate((light) => Number(light.style.getPropertyValue('--loud')));
  const shout = page.getByRole('button', { name: 'GOAL!', exact: true });
  const takeOut = page.getByRole('button', { name: /^Take out number/ });

  await page.goto('/tools/audio/#music');
  await page.getByRole('button', { name: 'Funky House', exact: true }).click();
  await expect.poll(loudness).toBeGreaterThan(0.05);
  await page.getByRole('link', { name: 'Sounds' }).click();
  await shout.click();

  for (const count of [1, 2]) {
    await page.getByRole('button', { name: '● Record' }).click();
    await expect(page.getByText('Now! Nice and loud!')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: '■ Done' }).click();
    await page.getByRole('button', { name: 'Keep it!' }).click();
    await expect(takeOut).toHaveCount(count);
    await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
  }

  await page.reload();
  await shout.click();
  await expect(takeOut).toHaveCount(2);
  await expect.poll(loudness).toBeGreaterThan(0.05);

  await page.getByRole('button', { name: 'Take out number 1' }).click();
  await expect(takeOut).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a microphone that is not allowed is explained', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await page.goto('/tools/audio/');
  await page.getByRole('button', { name: '● Record' }).click();
  await expect(page.getByText('The microphone is switched off for this page')).toBeVisible();
  await expect(page.getByRole('button', { name: '● Record' })).toBeVisible();
});
