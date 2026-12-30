import { readFileSync } from 'node:fs';
import { expect, test } from './test.ts';

test('new words can be heard, and are the same after a reload', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => ['error', 'warning'].includes(message.type()) && problems.push(message.text()));
  // The real maker needs a big download, so the server's answer is a voice that was made before.
  const asked: string[] = [];
  await page.route('**/api/voices/**', async (route) => {
    asked.push(`${new URL(route.request().url()).pathname} ${route.request().postDataJSON().lines[0]}`);
    await route.fulfill({ contentType: 'audio/ogg', body: readFileSync('assets/audio/say-goal-1.ogg') });
  });

  await page.goto('/tools/voices/');
  const words = page.getByRole('textbox', { name: 'Words 1' });
  const most = page.getByRole('slider', { name: 'Most' });
  await words.fill('Best goal ever!');
  await most.fill('0.9');
  await page.getByRole('button', { name: /Most echo/ }).click();
  await expect.poll(() => asked).toContain('/api/voices/try/4/4 Best goal ever!');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('is in the game!')).toBeVisible();
  expect(asked).toContain('/api/voices/keep/goal/4 Best goal ever!');

  await page.reload();
  await expect(words).toHaveValue('Best goal ever!');
  await expect(most).toHaveValue('0.9');
  expect(problems).toEqual([]);
});
