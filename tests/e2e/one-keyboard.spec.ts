import { expect, gameTime, holdKey, type Page, realTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';
import { commandsIn } from '../../src/game/saved/commands.ts';
import type { SavedGame } from '../../src/game/saved/saved_game.ts';

const look = { number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
const [first, second] = ['Player 1', 'Player 2'];

async function begin(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.addInitScript((look) => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = { id: 'Xbox pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 };
    let isThere = false;
    Object.defineProperty(navigator, 'getGamepads', { value: () => (isThere ? [pad] : []) });
    // Somebody takes a gamepad and presses its lowest button, or lets it go.
    Object.assign(window, { pressPad(down: boolean) { isThere = true; Object.assign(buttons[0] ?? {}, { pressed: down }); } });
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: { ...look, name: 'Sky' }, p2: { ...look, name: 'Bo' } }));
    localStorage.setItem('kick-and-dunk.training', '{"one":{"asked":true},"p2":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["one","p2"]}');
  }, look);
  return errors;
}
const half = (page: Page, name = '') => page.getByRole('group', { name });
async function twoPlayers(page: Page) {
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
}

test('two people at one keyboard join, and run and shoot at the same time', async ({ page, request }) => {
  test.setTimeout(90_000);
  const errors = await begin(page);
  await page.goto('/?mute&quality=low&debug&keep&assist=0');
  await twoPlayers(page);
  await expect(half(page, first)).toContainText('Press any button!');
  await page.keyboard.press('a');
  await expect(half(page, first)).toContainText('Keyboard, left side');
  await expect(half(page, second)).toContainText('Press a key on this side!');
  await page.keyboard.press('ArrowUp');
  await expect(half(page, second)).toContainText('Keyboard, right side');
  // With nothing but their own half: the second takes the face that the first was looking at.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('.');
  await expect(half(page, second)).toContainText('Sky FC is ready!');
  // A second thought.
  await page.keyboard.press('/');
  await expect(half(page, second)).toContainText('Pick your team');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('.');
  await expect(half(page, second)).toContainText('Bo FC is ready!');
  await page.keyboard.press('g');
  await expect(page.getByRole('heading', { name: 'Sky FC against Bo FC' })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('button', { name: 'Play', exact: true }).click();

  const hints = page.locator('.hud .hints');
  await expect(hints).toHaveCount(2, { timeout: 30_000 });
  await expect(hints.nth(0)).toContainText('Space');
  await expect(hints.nth(0).locator('kbd')).toContainText(['A', 'W', 'S', 'D']);
  await expect(hints.nth(1).locator('.for-run kbd')).toHaveText('M');

  await pressToStart(page, { press: () => page.keyboard.press('g') });

  const speeds = async () => [...((await page.locator('pre').textContent()) ?? '').matchAll(/^own-(?:one|p2): .*?([\d.]+) m\/s/gm)].map(([, speed]) => Number(speed));
  // Away from each other, or they stop when they meet.
  const together = ['a', 'ArrowRight', ' ', 'm'];
  for (const key of together) await page.keyboard.down(key);
  await expect.poll(async () => (await speeds()).filter((speed) => speed > 2).length, { timeout: 30_000, intervals: [100] }).toBe(2);
  for (const key of ['g', '.']) await page.keyboard.down(key);
  await gameTime(page, 400);
  for (const key of ['g', '.', ...together]) await page.keyboard.up(key);

  // The one on the right can stop it too.
  await page.keyboard.press('Backspace');
  await expect(page.getByRole('button', { name: 'Carry on' })).toBeVisible();
  const number = Number(/\d+/.exec((await page.locator('.pause-card').getByText(/Game \d+/).textContent()) ?? '')?.[0]);
  await expect(async () => {
    const game: SavedGame = await (await request.get(`http://127.0.0.1:3290/api/games/${number}`)).json();
    const [one, two] = ['own-one', 'own-p2'].map((id) => game.parts.flatMap(({ commands }) => commandsIn(commands[id] ?? {})));
    const both = (one ?? []).filter((command, i) => command?.shoot && command.run && command.move.x < 0 && two?.[i]?.shoot && two[i].run && two[i].move.x > 0);
    expect(both.length).toBeGreaterThan(5);
  }).toPass({ timeout: 10_000 });
  expect(errors).toEqual([]);
});

test('both halves of the keyboard work in the menus, and one press does one thing', async ({ page, request }) => {
  test.setTimeout(180_000);
  const errors = await begin(page);
  await page.goto('/?mute&quality=low&keep&assist=0');
  await twoPlayers(page);
  await expect(half(page, first)).toContainText('Press any button!');
  for (const [key, name] of [['f', first], ['/', second]] as const) {
    await page.keyboard.press(key);
    await expect(half(page, name)).toContainText('Pick your team');
  }
  for (const key of ['f', ',']) await page.keyboard.press(key);
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('g');
  await expect(page.locator('.hud .hints')).toHaveCount(2, { timeout: 30_000 });

  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const carryOn = button('Carry on');
  /** As a keyboard says it: the first press, and then the same again for as long as it is held. */
  const hold = async (key: string, times = 4) => { for (let i = 0; i < times; i++) await page.keyboard.down(key); };
  const pause = async () => {
    await page.keyboard.press('Backspace');
    await expect(carryOn).toBeFocused({ timeout: 2000 });
  };
  await expect(pause).toPass({ timeout: 20_000 });
  // The other one was still tapping to shoot.
  await realTime(page, async () => {
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('.');
      await gameTime(page, 150);
    }
    await expect(carryOn).toBeFocused();
  });
  await gameTime(page, 800);
  await page.keyboard.press('g');
  await expect(carryOn).toBeHidden();

  // The key for shooting starts the match, and is not a shot: they are counted below.
  await pressToStart(page, { press: () => page.keyboard.press('g') });
  // Shooting and running when the other one stops the game, once it has begun.
  await expect(page.locator('.hud .time')).not.toContainText('3:00', { timeout: 30_000 });
  for (const key of ['s', 'g']) await page.keyboard.down(key);
  await gameTime(page, 300);
  await pause();
  await hold('g');
  await hold('s');
  await expect(carryOn).toBeFocused();
  for (const key of ['s', 'g']) await page.keyboard.up(key);

  await gameTime(page, 800);
  await page.keyboard.press('s');
  await expect(button('Settings')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(button('Stop playing')).toBeFocused();
  await page.keyboard.press('w');
  await expect(button('Settings')).toBeFocused();
  // Held, it opens the page and nothing on it.
  await hold('f');
  await page.keyboard.up('f');
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.keyboard.press('s');
  await page.keyboard.press('d');
  await expect(button('Controls')).toBeFocused();
  await page.keyboard.press('g');
  await expect(button('Change buttons')).toBeFocused();
  await hold('f');
  await page.keyboard.up('f');
  await expect(page.getByRole('heading', { name: 'Change buttons' })).toBeVisible();
  await expect(page.locator('.changing')).toHaveCount(0);

  // Here the keys are tried out, so they light up and press nothing. The arrows and Enter still do what they do everywhere.
  const run = page.getByRole('button', { name: /^Run faster/ });
  await run.focus();
  await page.keyboard.down('g');
  await expect(page.locator('.keys .held')).toHaveText(['G']);
  await page.keyboard.up('g');
  await expect(page.locator('.changing')).toHaveCount(0);
  // The key that is waited for is only that, however long it is held.
  await run.press('Enter');
  await hold('r');
  await page.keyboard.up('r');
  await expect(run).toHaveText('Run fasterR');
  await expect(run).toBeFocused();
  await page.locator('#action-shoot').press('Enter');
  await hold('e');
  await page.keyboard.up('e');
  await expect(page.locator('#action-shoot')).toHaveText('Shoot / DunkE');
  // While a key is waited for, Escape stops only that. After that it is one step each time.
  await run.press('Enter');
  await expect(page.locator('.changing')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.changing')).toHaveCount(0);
  await expect(run).toHaveText('Run fasterR');
  for (const name of ['Change buttons', 'Controls', 'Settings']) {
    await page.keyboard.press('Escape');
    await expect(button(name)).toBeFocused();
  }
  await page.keyboard.press('w');

  // The new key for shooting presses, the old one does not.
  await expect(carryOn).toBeFocused();
  await page.keyboard.press('g');
  await gameTime(page, 200);
  await expect(carryOn).toBeVisible();
  const number = Number(/\d+/.exec((await page.locator('.pause-card').getByText(/Game \d+/).textContent()) ?? '')?.[0]);
  const shots = async (id: string) => {
    const game: SavedGame = await (await request.get(`http://127.0.0.1:3290/api/games/${number}`)).json();
    return game.parts.flatMap(({ commands }) => commandsIn(commands[id] ?? {})).filter((command, i, all) => command?.shoot && !all[i - 1]?.shoot).length;
  };
  // Pressed once in the match, when it was stopped in the middle of it.
  await expect.poll(() => shots('own-one')).toBe(1);
  await holdKey(page, 'e', 300);
  await expect(carryOn).toBeHidden();
  // Once this later one has been written down, so has whatever came before it.
  await gameTime(page, 300);
  await holdKey(page, '.', 300);
  await pause();
  await expect.poll(() => shots('own-p2')).toBe(1);
  expect(await shots('own-one')).toBe(1);

  // In the campaign there is one of them, and the letters of the halves are nothing special any more.
  await button('Stop playing').click();
  const heading = (name: string) => expect(page.getByRole('heading', { name })).toBeVisible({ timeout: 30_000 });
  const back = () => page.locator('[data-back]').first().click();
  await heading('Sky FC against Bo FC');
  await back();
  await heading('Who is playing?');
  await back();
  await heading('How many players?');
  await back();
  const campaign = page.getByRole('button', { name: 'Campaign' });
  await campaign.click();
  await expect(campaign).toBeHidden({ timeout: 30_000 });
  const chosen = page.locator('#menu [data-chosen]');
  await expect(chosen).toBeVisible({ timeout: 30_000 });
  await gameTime(page, 1500);
  const was = await chosen.textContent();
  for (const key of ['w', 's', 'a', 'd', 'g', '.']) {
    await page.keyboard.press(key);
    await expect(chosen).toHaveText(was ?? '', { timeout: 500 });
  }
  expect(errors).toEqual([]);
});

test('two people at one keyboard press Again with their own keys, and not by tapping on when it is over', async ({ page }) => {
  test.setTimeout(150_000);
  const errors = await begin(page);
  await page.goto('/?mute&quality=low&minutes=0.05&difficulty=hard&seed=8&assist=0');
  await twoPlayers(page);
  await expect(half(page, first)).toContainText('Press any button!');
  for (const [key, name] of [['f', first], ['/', second]] as const) {
    await page.keyboard.press(key);
    await expect(half(page, name)).toContainText('Pick your team');
  }
  for (const key of ['f', ',']) await page.keyboard.press(key);
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  await expect(button(/^Play$/)).toBeFocused({ timeout: 30_000 });
  // Together, because against each other nobody would ever score.
  await button(/^How: Against/).focus();
  await page.keyboard.press('f');
  await page.keyboard.press('d');
  await page.keyboard.press('g');
  await expect(button(/^How: Together/)).toBeFocused();
  await page.keyboard.press('s');
  await expect(button(/^Play$/)).toBeFocused();
  await page.keyboard.press('.');

  await pressToStart(page, { press: () => page.keyboard.press(',') });
  const again = button(/^Again$/);
  const tap = async () => {
    await page.keyboard.press('g');
    await gameTime(page, 150);
  };
  // Left alone the computer scores. Somebody who shoots at everything can keep it nil all for minutes.
  const scored = page.getByText(/(Sky FC|Red) [1-9]/);
  await expect.poll(() => scored.count(), { timeout: 80_000, intervals: [50] }).toBeGreaterThan(0);
  // Still trying to shoot as it ends, and for a while after.
  await realTime(page, async () => {
    await expect(async () => {
      await tap();
      await expect(again).toBeEnabled({ timeout: 50 });
    }).toPass({ timeout: 100_000, intervals: [0] });
    for (let i = 0; i < 10; i++) await tap();
    await expect(again).toBeVisible();
  });
  await gameTime(page, 1500);
  await page.keyboard.press('d');
  await expect(again).toBeFocused();
  await page.keyboard.press('g');
  await expect(again).toBeHidden();
  await expect(page.locator('.hud .hints')).toHaveCount(2, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('a name can still be typed with the keys of the two halves', async ({ page }) => {
  const errors = await begin(page);
  await page.goto('/?mute&quality=low');
  await twoPlayers(page);
  await expect(half(page, first)).toContainText('Press any button!');
  for (const [key, name] of [['f', first], ['/', second]] as const) {
    await page.keyboard.press(key);
    await expect(half(page, name)).toContainText('Pick your team');
  }
  for (const key of ['f', ',']) await page.keyboard.press(key);
  await expect(page.getByRole('heading', { name: 'Sky FC against Bo FC' })).toBeVisible({ timeout: 30_000 });
  await page.locator('[data-back]').first().click();
  await expect(half(page, first)).toContainText('Pick your team', { timeout: 30_000 });
  // Past both of them is New team.
  await page.keyboard.press('d');
  await page.keyboard.press('d');
  await page.keyboard.press('g');
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.focus();
  // The press that begins the typing is not a letter, also when it is held.
  for (let i = 0; i < 4; i++) await page.keyboard.down('g');
  await page.keyboard.up('g');
  await page.keyboard.type('Wadsfg');
  await expect(name).toHaveValue('Wadsfg');
  expect(errors).toEqual([]);
});

test('each has keys of their own that never clash, and both are there again after a reload', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = await begin(page);
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  const shoot = page.getByRole('button', { name: /^Shoot/ });
  const tab = (name: string) => page.locator('.whose').getByRole('button', { name: new RegExp(`^${name}`) });
  const home = async () => {
    await expect(page.getByRole('heading', { name: /against/ })).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.locator('.hud .hints')).toHaveCount(2, { timeout: 30_000 });
    await expect(async () => {
      await page.keyboard.press('Escape');
      await expect(settings).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 20_000 });
    await settings.click();
    for (const name of ['Controls', 'Change buttons']) await page.getByRole('button', { name, exact: true }).click();
  };
  await page.goto('/?mute&quality=low');
  await twoPlayers(page);
  await expect(half(page, first)).toContainText('Press any button!');
  for (const [key, name] of [['f', first], ['/', second]] as const) {
    await page.keyboard.press(key);
    await expect(half(page, name)).toContainText('Pick your team');
  }
  for (const key of ['f', ',']) await page.keyboard.press(key);
  await home();

  await expect(tab('Sky')).toHaveAttribute('aria-current', 'true');
  // Several at once light up, whoever they belong to, and holding the space bar presses nothing.
  for (const key of ['w', ' ', 'ArrowUp']) await page.keyboard.down(key);
  await expect(page.locator('.down .held')).toHaveCount(3);
  await expect(page.locator('.keys .held')).toHaveText(['W', 'Space']);
  for (const key of ['w', ' ', 'ArrowUp']) await page.keyboard.up(key);
  await expect(page.locator('.controls .held')).toHaveCount(0);
  await shoot.click();
  await page.keyboard.press('.');
  await expect(shoot).toHaveText('Shoot / Dunk.');
  await expect(page.locator('.message')).toHaveText("Swapped! Bo's Shoot / Dunk is now G.");
  await tab('Bo').click();
  await expect(shoot).toHaveText('Shoot / DunkG');

  await page.reload();
  await twoPlayers(page);
  // Nobody has to press anything first, but they can say it again.
  await expect(half(page, first)).toContainText('Keyboard, left side');
  await expect(half(page, second)).toContainText('Keyboard, right side');
  const sayAgain = async () => {
    await expect(half(page, first)).toContainText('Press any button!');
    for (const [key, name] of [['f', first], ['/', second]] as const) {
      await page.keyboard.press(key);
      await expect(half(page, name)).toContainText('Pick your team');
    }
  };
  await page.getByRole('button', { name: /^Change controls/ }).click();
  await sayAgain();
  // So does going back with the keys at the right, and that press is not an answer already.
  await page.keyboard.press('Backspace');
  await gameTime(page, 400);
  await sayAgain();
  await expect(half(page, first)).toContainText('Keyboard, left side');
  // A gamepad that is nobody's says the same, also when somebody has picked a face already.
  await page.keyboard.press('f');
  await expect(half(page, first)).toContainText('Sky FC is ready!');
  for (const down of [true, false]) {
    await page.evaluate((isDown) => (window as unknown as { pressPad(down: boolean): void }).pressPad(isDown), down);
    await gameTime(page, 200);
  }
  await sayAgain();
  await page.keyboard.press('f');
  // The key that is now theirs for shooting.
  await page.keyboard.press('g');
  await home();
  await expect(shoot).toHaveText('Shoot / Dunk.');
  await tab('Bo').click();
  await expect(shoot).toHaveText('Shoot / DunkG');
  expect(errors).toEqual([]);
});

test('after two at one keyboard, whoever plays the Campaign has all of it, and only their own controls and settings', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = await begin(page);
  await page.goto('/?mute&quality=low&debug');
  await twoPlayers(page);
  for (const [key, name] of [['f', first], ['/', second]] as const) {
    await page.keyboard.press(key);
    await expect(half(page, name)).toContainText('Pick your team');
  }
  for (const key of ['f', ',']) await page.keyboard.press(key);
  await expect(page.getByRole('heading', { name: 'Sky FC against Bo FC' })).toBeVisible({ timeout: 30_000 });

  // From there to the title with nothing but Back.
  const campaign = page.getByRole('button', { name: 'Campaign' });
  await expect(async () => {
    await page.keyboard.press('Escape');
    await expect(campaign).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await campaign.click();
  await page.getByRole('button', { name: 'Play', exact: true }).click({ timeout: 30_000 });
  await page.getByRole('region', { name: /^Hello from/ }).getByRole('button', { name: 'Play' }).click({ timeout: 30_000 });
  await expect(page.locator('.hud .hints')).toHaveCount(1, { timeout: 40_000 });
  await pressToStart(page);
  // The arrows were the other one's a moment ago.
  await page.keyboard.down('ArrowRight');
  const speed = async () => Number(/^own-one: .*?([\d.]+) m\/s/m.exec((await page.locator('pre').textContent()) ?? '')?.[1]);
  await expect.poll(speed, { timeout: 30_000, intervals: [100] }).toBeGreaterThan(2);
  await page.keyboard.up('ArrowRight');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.locator('.whose button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Arrows + Z X C' })).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await page.getByRole('button', { name: 'Playing', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Change player/ })).toHaveCount(1);
  expect(errors).toEqual([]);
});
