import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { expect, type Page, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

/** Where the test's own server would keep somebody: see playwright.config.ts. */
const COPIES = 'temp/e2e-content/progress';
const face = (page: Page, name: string) => page.getByRole('button', { name: `${name} FC`, exact: true });

async function addSomebody(page: Page, look: string, name: string) {
  await page.getByRole('button', { name: `Look like ${look}` }).click();
  await page.getByRole('textbox', { name: 'Name' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type(name);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'That is me!' }).click();
  // Whatever colours and badge nobody has yet, and a name of their own.
  await page.locator('.team-choices [aria-current]').click();
  await expect(page.getByRole('heading', { name: 'Pick your badge' })).toBeVisible();
  await page.locator('.team-choices [aria-current]').click();
  await page.getByRole('button', { name: 'That is us!' }).click();
  await expect(page.locator('.my-player')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(face(page, name)).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.wipe')).toHaveCount(0);
}

test('two people are both there after a refresh, each with their own look and stars, and a script never touches the copies on the server', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  const asked: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('request', (request) => request.url().includes('/api/progress') && asked.push(request.url()));

  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: /^Teams/ }).click();
  await addSomebody(page, 'Flash', 'Zoom');
  await page.getByRole('button', { name: 'New team' }).click();
  await addSomebody(page, 'Ruby', 'Bo');
  const pictures = () => Promise.all(['Zoom', 'Bo'].map((name) => face(page, name).locator('img').getAttribute('src')));
  const before = await pictures();
  expect(before[0]).not.toBe(before[1]);
  // A lesson for each star would take minutes. That they are earned is in practice.spec.ts.
  await page.evaluate(() => localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true,"stars":{"flick-up":3}},"p2":{"asked":true,"stars":{"flick-up":1}}}'));

  // Each time after a refresh, so that nothing is only remembered.
  for (const [name, stars] of [['Zoom', '3 of 15'], ['Bo', '1 of 15']] as const) {
    await page.goto('/?mute&quality=low');
    await page.getByRole('button', { name: /^Teams/ }).click();
    await expect(face(page, 'Bo')).toBeVisible({ timeout: 30_000 });
    expect(await pictures()).toEqual(before);
    await face(page, name).click();
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(name, { timeout: 30_000 });
    await page.goto('/?mute&quality=low&practice');
    await expect(page.getByRole('button', { name: new RegExp(`^First steps.*${stars}`) })).toBeVisible({ timeout: 30_000 });
  }

  await page.goto('/?arcade&mute&minutes=0.05&difficulty=hard&seed=8&assist=0&quality=low');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await pressToStart(page);
  await expect(page.getByRole('img', { name: /^(You win|Try again|So close)/ })).toBeVisible({ timeout: 60_000 });
  expect(asked).toEqual([]);
  expect(existsSync(COPIES)).toBe(false);
  expect(errors).toEqual([]);
});

test('a profile and a match made by a script leave the server\'s folder exactly as it was, also when somebody has things in there', async ({ page }) => {
  test.setTimeout(150_000);
  const born = 'somebody-real';
  const look = JSON.parse(readFileSync('content/characters/flash.json', 'utf8')) as object;
  const kept = { save: 7, born, player: { ...look, name: 'Real' }, training: { asked: true, stars: { 'flick-up': 3 } }, changed: { player: 1000, training: 1000 } };
  const folder = () => Object.fromEntries(readdirSync(COPIES).sort().map((name) => [name, readFileSync(`${COPIES}/${name}`, 'utf8')]));
  try {
    mkdirSync(COPIES, { recursive: true });
    writeFileSync(`${COPIES}/one.json`, JSON.stringify(kept));
    const before = folder();

    await page.goto('/?mute&quality=low');
    await page.getByRole('button', { name: /^Teams/ }).click();
    // Had the copy been read, the first person would be there, and the page would not ask for a new one.
    await addSomebody(page, 'Flash', 'Zoom');
    await expect(face(page, 'Real')).toHaveCount(0);
    await page.goto('/?arcade&mute&minutes=0.05&difficulty=hard&seed=8&assist=0&quality=low');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await pressToStart(page);
    await expect(page.getByRole('img', { name: /^(You win|Try again|So close)/ })).toBeVisible({ timeout: 60_000 });
    // Saving waits a moment, and tries again when the page goes away.
    await page.goto('/?mute&quality=low');
    await expect(page.getByRole('button', { name: /^Teams/ })).toBeVisible({ timeout: 30_000 });
    expect(folder()).toEqual(before);
  } finally {
    rmSync(COPIES, { recursive: true, force: true });
  }
});
