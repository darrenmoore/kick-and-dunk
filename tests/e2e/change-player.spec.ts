import { expect, glimpse, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

test('whoever chose it in Settings can change player in a match, also after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const row = page.getByRole('button', { name: /^Change player/ });
  const openPlaying = async () => {
    for (const name of ['Settings', 'Playing']) await page.getByRole('button', { name, exact: true }).click();
  };
  const hint = page.locator('.hint.for-switch');

  await page.goto('/?mute');
  await openPlaying();
  await expect(row).toHaveAccessibleName('Change player: Off');
  await row.click();
  await page.getByRole('button', { name: 'Button', exact: true }).click();
  await expect(row).toHaveAccessibleName('Change player: Button');

  await page.goto('/?play&mute&quality=low&match=big-match&seed=5');
  await pressToStart(page);
  // Only once somebody else has the ball: with it she passes instead.
  await glimpse(hint.filter({ hasText: /Change player/ }), 40_000);
  await page.keyboard.press('KeyV');

  await page.keyboard.press('Escape');
  await openPlaying();
  await expect(row).toHaveAccessibleName('Change player: Button');
  await expect(page.getByText('from the next match')).toBeVisible();
  expect(errors).toEqual([]);
});
