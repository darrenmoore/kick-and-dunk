import { expect, test } from '@playwright/test';

test('a changed arena is the same after a reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  const long = page.getByRole('slider', { name: 'Long' });
  const fence = page.getByRole('checkbox', { name: 'Fence' });
  const fenceSettings = page.getByText('Fence', { exact: true });
  const fenceHeight = page.locator('.piece', { has: fence }).getByRole('slider', { name: 'Height', exact: true });
  const save = page.getByRole('button', { name: 'Save', exact: true });

  await page.goto('/tools/arena/');
  await expect(page.getByRole('button', { name: 'Test Park', exact: true })).toBeVisible();
  await expect(save).toBeHidden();

  await long.fill('20.5');
  await expect(page.getByRole('button', { name: 'Test Park, not saved yet' })).toBeVisible();
  await fence.check();
  await fenceSettings.click();
  await fenceHeight.fill('3.1');
  await page.getByRole('button', { name: 'Goal at the left end' }).click();

  await save.click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();

  await page.reload();
  await expect(long).toHaveValue('20.5');
  await expect(fence).toBeChecked();
  await fenceSettings.click();
  await expect(fenceHeight).toHaveValue('3.1');
  expect(errors).toEqual([]);
});

test('an arena that would not work is explained, and a file that will not open is never replaced', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept('Old Park'));
  await page.goto('/tools/arena/');
  await expect(page.getByText('would not open, so they are not here: old-park')).toBeVisible();
  await page.getByRole('button', { name: 'OK', exact: true }).click();

  await page.getByRole('button', { name: 'Copy', exact: true }).click();
  const hoop = page.getByRole('slider', { name: 'Hoop height' });
  await page.getByRole('slider', { name: 'Goal height' }).fill('2.5');
  await hoop.fill('2.2');
  await expect(page.getByText('Hoop height should be above the goal')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();

  await hoop.fill('3');
  const saved = page.waitForRequest((request) => request.method() === 'PUT');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  expect((await saved).url()).toMatch(/\/arenas\/old-park-2$/);
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
});

test('scenery that is switched off comes back where it stood, even after a reload', async ({ page }) => {
  const places = async () => {
    const arena = await (await page.request.get('/api/content/arenas/sunset-city')).json();
    return arena.scenery.find(({ piece }: { piece: string }) => piece === 'palm-tree').places;
  };
  const palms = page.getByRole('checkbox', { name: 'Palm tree' });
  const saved = page.getByRole('button', { name: 'Saved!' });
  await page.goto('/tools/arena/');
  await expect(palms).toBeChecked();
  const before = await places();

  await palms.uncheck();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(saved).toBeVisible();
  await page.reload();
  await expect(palms).not.toBeChecked();

  await palms.check();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(saved).toBeVisible();
  const after = await places();
  expect(after).toHaveLength(2);
  expect(after).toEqual(before.map((place: object) => ({ y: 0, turn: 0, size: 1, ...place })));
});

test('saving asks first when the file was edited by hand while the tool was open', async ({ page }) => {
  const file = '/api/content/arenas/sunset-city';
  const load = async () => (await page.request.get(file)).json();
  const editByHand = async (width: number) => {
    const arena = await load();
    await page.request.put(file, { data: { ...arena, pitch: { ...arena.pitch, width } } });
  };
  const long = page.getByRole('slider', { name: 'Long' });
  const wide = page.getByRole('slider', { name: 'Wide', exact: true });
  const save = page.getByRole('button', { name: 'Save', exact: true });
  const question = page.getByText('was changed somewhere else since you opened it');
  await page.goto('/tools/arena/');

  await long.fill('22');
  await editByHand(12.5);
  await save.click();
  await expect(question).toBeVisible();
  expect((await load()).pitch).toMatchObject({ width: 12.5 });
  await page.getByRole('button', { name: 'Use the other one' }).click();
  await expect(wide).toHaveValue('12.5');
  await expect(long).not.toHaveValue('22');
  await expect(question).toBeHidden();

  await long.fill('23');
  await editByHand(13);
  await save.click();
  await page.getByRole('button', { name: 'Keep mine' }).click();
  await expect(page.getByRole('button', { name: 'Saved!' })).toBeVisible();
  expect((await load()).pitch).toMatchObject({ length: 23, width: 12.5 });
});
