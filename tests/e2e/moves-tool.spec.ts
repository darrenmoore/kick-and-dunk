import { expect, test } from '@playwright/test';

test.beforeEach(({ page }) => page.addInitScript(() => void (navigator.getGamepads = () => [])));

test('a move is done with one press, stepped through, changed and saved', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const now = page.locator('#now');
  const windUp = page.getByRole('slider', { name: 'Wind-up' });

  await page.goto('/tools/moves/?mute&quality=low&seed=1&move=wall-run');
  await expect(page.getByRole('button', { name: 'Wall Run' })).toHaveAttribute('aria-current', 'true');
  await expect(windUp).toBeHidden();
  await page.getByRole('button', { name: 'Slam Dunk' }).click();
  await expect(now).toContainText('winding up');

  const seconds = async () => Number.parseFloat(await now.textContent() ?? '');
  const step = page.getByRole('button', { name: 'One step' });
  await step.click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  const from = await seconds();
  for (let i = 0; i < 6; i++) await step.click();
  await expect.poll(seconds).toBeCloseTo(from + 0.1, 1);

  await windUp.fill('0.6');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
  const saved = await (await page.request.get('/api/content/moves/slam-dunk')).json();
  expect(saved).toMatchObject({ id: 'slam-dunk', name: 'Slam Dunk', numbers: { windUp: 0.6 } });
  await page.reload();
  await expect(windUp).toHaveValue('0.6');
  expect(errors).toEqual([]);
});

test('she can press the button herself', async ({ page }) => {
  await page.goto('/tools/moves/?mute&quality=low&seed=1&move=rainbow-flick&turn');
  const line = page.locator('#line');
  await expect(line).toContainText('Press');
  await page.keyboard.press('KeyC', { delay: 80 });
  await expect(line).toContainText('Yes!');
  await expect(line).toContainText('★☆☆');
});

test('a friend at the same keyboard has the right half of it, as in the game', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/tools/moves/?mute&quality=low&seed=1&move=slam-dunk');
  await expect(page.getByRole('button', { name: 'Slam Dunk' }).locator('kbd')).toHaveText('X');
  await page.getByRole('radio', { name: 'A friend' }).check({ timeout: 10_000 });
  await expect(page.locator('body')).toContainText('WASD + F G H');
  await expect(page.locator('body')).toContainText('Arrows + , . /');
  await expect(page.getByRole('button', { name: 'Slam Dunk' }).locator('kbd')).toHaveText('G');
});
