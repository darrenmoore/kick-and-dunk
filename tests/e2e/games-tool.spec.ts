import { execFileSync } from 'node:child_process';
import { expect, gameTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

// Browsers hear a gamepad wherever somebody is using it, so the owner's own match would steer the one in here.
test.beforeEach(({ page }) => page.addInitScript(() => void (navigator.getGamepads = () => [])));

test('a match that was played is kept, can be read and played again in Node, and watched', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  // With a team of her own, which the page that shows it knows only from the saved game.
  await page.goto('/?mute&quality=low');
  await page.evaluate(() => localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: {
    name: 'Zoom', number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 },
    club: { name: 'Thunder Cats', badge: 'cat', color: 'purple' },
  } })));
  // Scripts are not kept unless they ask.
  await page.goto('/?play&keep&mute&quality=low&minutes=0.15&difficulty=hard&seed=5');
  await pressToStart(page);
  await page.keyboard.down('ArrowRight');
  await gameTime(page, 6000);
  await page.keyboard.down('KeyX');
  await gameTime(page, 300);
  await page.keyboard.up('KeyX');
  await page.keyboard.up('ArrowRight');

  await page.keyboard.press('Escape');
  const number = page.locator('.game-number');
  await expect(number).toHaveText(/^Game \d+$/);
  const said = await number.textContent();
  await page.screenshot({ path: 'temp/screenshots/saved-pause.png' });
  await page.getByRole('button', { name: 'Carry on' }).click();

  await expect(page.getByRole('button', { name: 'New match' })).toBeFocused({ timeout: 90_000 });
  await expect(number).toHaveText(said ?? '');
  await page.screenshot({ path: 'temp/screenshots/saved-ending.png' });

  const story = execFileSync('node', ['scripts/game.mjs', said?.slice(5) ?? ''], { encoding: 'utf8', env: { ...process.env, GAMES_DIR: 'temp/e2e-games' } });
  expect(story).toContain('Over: ');
  expect(story).toMatch(/Pressed: .*shoot 1/);
  expect(story).toContain('everything still happens as it did');

  await page.evaluate(() => localStorage.clear());
  await page.goto('/tools/games/');
  await expect(page.getByRole('navigation', { name: 'Games' }).getByRole('button', { name: said ?? '' })).toHaveAttribute('aria-current', 'true');
  const time = page.getByRole('slider', { name: 'Time in the match' });
  await page.getByRole('navigation', { name: 'Moments' }).getByRole('button', { name: /GOAL|HOOP/ }).first().click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  const from = Number(await time.inputValue());
  await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(from + 60);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.screenshot({ path: 'temp/screenshots/saved-watch.png' });
  await time.fill(String(from));
  await page.getByRole('button', { name: '10 seconds' }).click();
  expect(Number(await time.inputValue())).toBeLessThan(from);
  expect(errors).toEqual([]);
});

test('a match played by a script is not kept, and the page says so when there is nothing to watch', async ({ page }) => {
  let sent = 0;
  page.on('request', (request) => void (request.url().includes('/api/games') && request.method() === 'POST' && sent++));
  await page.goto('/?play=practice&mute&quality=low&seed=1');
  await page.getByRole('img', { name: 'The game' }).waitFor();
  await gameTime(page, 5000);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Having a rest' })).toBeVisible();
  await expect(page.locator('.game-number')).toBeHidden();
  expect(sent).toBe(0);

  await page.route('**/api/games', (route) => route.fulfill({ json: [] }));
  await page.goto('/tools/games/');
  await expect(page.getByText('No games yet')).toBeVisible();
});

test('closing the page in the middle keeps what was played until then', async ({ page, request }) => {
  const begun = page.waitForResponse((response) => response.url().endsWith('/api/games') && response.request().method() === 'POST');
  await page.goto('/?play=practice&keep&mute&quality=low&seed=1');
  await page.getByRole('img', { name: 'The game' }).waitFor();
  const { number } = await (await begun).json();
  const lastStep = async () => (await (await request.get(`/api/games/${number}`)).json()).parts.at(-1).to;
  const first = await lastStep();
  await page.keyboard.down('ArrowRight');
  // Less than until it would have sent something by itself.
  await gameTime(page, 4000);
  await page.goto('about:blank');
  await expect.poll(lastStep).toBeGreaterThan(first + 60);
});

test('without a server the game goes on, and nothing is said about it', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let asked = 0;
  await page.route('**/api/games', (route) => (asked++, route.abort()));
  await page.goto('/?play=practice&keep&mute&quality=low&seed=1');
  await page.getByRole('img', { name: 'The game' }).waitFor();
  await expect.poll(() => asked).toBeGreaterThan(0);
  await page.keyboard.down('ArrowRight');
  await expect(page.locator('.hint', { hasText: 'Shoot' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Carry on' })).toBeVisible();
  await expect(page.locator('.game-number')).toBeHidden();
  expect(errors).toEqual([]);
});
