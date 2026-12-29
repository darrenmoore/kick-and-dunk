import { expect, test } from '@playwright/test';

test('a new player is still there, looking the same, after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  const name = page.getByRole('textbox', { name: 'Name' });
  const red = page.getByRole('radio', { name: 'Red', exact: true });
  const hairColour = page.getByRole('radio', { name: 'Hair colour 7' });
  const save = page.getByRole('button', { name: 'Save', exact: true });

  await page.goto('/tools/character/');
  await expect(page.getByRole('button', { name: /^Flash, number 7/ })).toBeVisible();

  await page.getByRole('button', { name: 'New', exact: true }).click();
  await expect(save).toBeDisabled();
  await name.fill('Zoë B');
  await red.check();
  await hairColour.check();

  const kick = page.getByRole('button', { name: 'Kick', exact: true });
  await kick.click();
  await expect(kick).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Idle' })).toHaveAttribute('aria-pressed', 'true');

  await save.click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: /^Zoë B, number 1, Red$/ }).click();
  await expect(name).toHaveValue('Zoë B');
  await expect(red).toBeChecked();
  await expect(hairColour).toBeChecked();
  expect(errors).toEqual([]);
});

test('a player saved after the server came back has one card, not two', async ({ page }) => {
  await page.route('**/api/content/characters', (route) => route.abort(), { times: 1 });
  await page.goto('/tools/character/');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

  await page.getByRole('textbox', { name: 'Name' }).fill('Milo');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  await expect(page.getByRole('button', { name: /^Flash, number 7/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Milo, number 1/ })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Try again' })).toBeHidden();
});

test('Surprise me can be undone for a player who was never saved', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/tools/character/');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Zara');
  const bun = page.getByRole('radio', { name: 'Bun', exact: true });
  await bun.check();
  const skin = page.getByRole('radio', { name: 'Skin 6' });
  await skin.check();

  await page.getByRole('button', { name: 'Surprise me' }).click();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();

  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Zara');
  await expect(bun).toBeChecked();
  await expect(skin).toBeChecked();
});
