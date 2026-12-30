import { expect, gameTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

interface Pads { hold(pad: number, button: number, down: boolean): void; stick(pad: number, x: number, y: number): void; unplug(pad: number, away: boolean): void }
declare global { interface Window { pads: Pads } }

test('two people with a gamepad each join, play until the end and have a rematch', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.addInitScript(() => {
    const all = [0, 1].map((index) => ({
      id: 'Xbox pad', index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], timestamp: 0,
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    }));
    const away = new Set<number>();
    window.pads = {
      hold: (pad, button, down) => void Object.assign(all[pad]?.buttons[button] ?? {}, { pressed: down, value: Number(down) }),
      stick: (pad, x, y) => void Object.assign(all[pad]?.axes ?? [], [x, y]),
      unplug: (pad, isAway) => void (isAway ? away.add(pad) : away.delete(pad)),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => all.map((pad) => (away.has(pad.index) ? null : pad)) });
  });
  const [A, B, MENU, RIGHT, UP, DOWN] = [0, 1, 9, 15, 12, 13];
  const tap = async (pad: number, button: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([p, b, isDown]) => window.pads.hold(p, b, isDown), [pad, button, down] as const);
      // Longer than two presses may be one press of one gamepad.
      await gameTime(page, 150);
    }
  };

  // Hard, and nobody plays for the two of them: the sooner the others score, the sooner it is over.
  await page.goto('/?mute&quality=low&minutes=0.05&difficulty=hard&seed=8&assist=0');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const isMe = page.getByRole('button', { name: 'That is me!' });
  // While the players are still being made, a quick press on a gamepad can fall between two pictures.
  await expect(page.locator('.scene.shown')).toHaveCount(1, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Arcade' }).focus();
  await tap(0, A);
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused();
  await tap(0, RIGHT);
  await tap(0, A);
  // Nobody is there yet, so both say who they are, with nothing but a gamepad.
  for (const heading of ['Player 1: who are you?', 'Player 2: who are you?']) {
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await tap(0, A);
    await expect(isMe).toBeFocused();
    await tap(0, A);
    for (const next of ['Pick your colours', 'Pick your badge', 'Name your team']) {
      await expect(page.getByRole('heading', { name: next })).toBeVisible();
      await tap(0, A);
    }
  }
  const [first, second] = [page.getByRole('group', { name: 'Player 1' }), page.getByRole('group', { name: 'Player 2' })];
  await expect(first).toContainText('Press any button!');
  // Back with the gamepad that has joined, and in again.
  await tap(1, A);
  await expect(first).toContainText('Controller');
  await tap(1, B);
  await expect(page.getByRole('button', { name: '2 players' })).toBeFocused();
  await tap(0, A);
  await tap(0, A);
  await tap(1, A);
  await expect(second).toContainText('Pick your team');
  // One that is pulled out says whose it was.
  await page.evaluate(() => window.pads.unplug(1, true));
  await expect(second).toContainText('Where is your controller?');
  await expect(first).not.toContainText('Where is your controller?');
  await page.evaluate(() => window.pads.unplug(1, false));
  // The first takes Ruby, whom the second was looking at, so the second cannot have her too.
  await tap(0, RIGHT);
  await tap(0, A);
  await expect(first).toContainText('Ruby FC is ready!');
  await tap(1, RIGHT);
  await tap(1, RIGHT);
  await tap(1, A);
  // That was New team. Back again they still have their controllers, and one more Back asks for those too.
  await expect(isMe).toBeVisible();
  await tap(1, B);
  await expect(first).toContainText('Pick your team');
  // The second half of a double click on Back lands on the Back of this page, and does not count.
  await second.getByRole('button', { name: 'New team' }).click();
  await expect(isMe).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).dblclick();
  await expect(page.getByRole('heading', { name: 'Who is playing?' })).toBeVisible();
  await expect(first).toContainText('Pick your team');
  await tap(0, B);
  await expect(first).toContainText('Press any button!');
  await expect(second).toContainText('Then you!');
  await tap(0, A);
  await tap(1, A);
  await tap(0, A);
  await expect(first).toContainText('Flash FC is ready!');
  await tap(1, A);
  await expect(page.getByRole('heading', { name: 'Flash FC against Ruby FC' })).toBeVisible({ timeout: 30_000 });
  await expect(play).toBeFocused();
  // Together, because against each other nobody would ever score.
  await tap(0, UP);
  await tap(0, RIGHT);
  await expect(page.getByRole('button', { name: /^How: Against/ })).toBeFocused();
  await tap(0, A);
  await tap(0, RIGHT);
  await tap(0, A);
  await expect(page.getByRole('button', { name: /^How: Together/ })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Flash + Ruby against Red' })).toBeVisible();
  await tap(0, DOWN);
  await expect(play).toBeFocused();
  await tap(0, A);

  await expect(page.locator('.hud .hints')).toHaveCount(2, { timeout: 30_000 });
  const carryOn = page.getByRole('button', { name: 'Carry on' });
  // Either of them can stop it, and the other can carry on.
  await expect(async () => {
    await tap(1, MENU);
    await expect(carryOn).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 20_000 });
  await tap(0, B);
  await expect(carryOn).toBeHidden();
  await page.evaluate(() => window.pads.unplug(0, true));
  await expect(page.getByRole('heading', { name: /press a button on your controller/ })).toBeVisible();
  await page.evaluate(() => window.pads.unplug(0, false));
  await expect(page.getByRole('heading', { name: 'Having a rest' })).toBeVisible();
  // At once it could still be somebody trying to shoot.
  await gameTime(page, 800);
  await tap(0, A);
  await expect(carryOn).toBeHidden();
  // All of that was before the match had begun. The second of them can start it too.
  await pressToStart(page, { press: () => tap(1, A) });

  const again = page.getByRole('button', { name: 'Again', exact: true });
  await expect(again).toBeEnabled({ timeout: 80_000 });
  await tap(1, RIGHT);
  await expect(again).toBeFocused();
  await tap(1, A);
  await expect(again).toBeHidden();
  await expect(page.locator('.hud .hints')).toHaveCount(2, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('one on the keyboard and one on a gamepad pick their players at the same time', async ({ page }) => {
  await page.addInitScript(() => {
    const look = { number: 7, hair: { style: 'ponytail', color: '#6a2fd0' }, skin: '#c98a5e', extras: [], body: { height: 1.3, build: 1, headSize: 1 } };
    localStorage.setItem('kick-and-dunk.my-player', JSON.stringify({ one: { ...look, name: 'Sky' }, p2: { ...look, name: 'Bo' }, p3: { ...look, name: 'Pip' } }));
    localStorage.setItem('kick-and-dunk.training', '{"p3":{"asked":true}}');
    localStorage.setItem('kick-and-dunk.profiles', '{"last":["p3","one"]}');
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    Object.assign(window, { press: (i: number, down: boolean) => Object.assign(buttons[i] ?? {}, { pressed: down }) });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{ id: 'Xbox pad', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons, timestamp: 0 }] });
  });
  const tap = async (button: number) => {
    for (const down of [true, false]) {
      await page.evaluate(([i, isDown]) => (window as unknown as { press(i: number, down: boolean): void }).press(Number(i), Boolean(isDown)), [button, down]);
      await gameTime(page, 150);
    }
  };
  await page.goto('/?mute&quality=low');
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
  const [first, second] = [page.getByRole('group', { name: 'Player 1' }), page.getByRole('group', { name: 'Player 2' })];
  await page.keyboard.press('Enter');
  await expect(first).toContainText('Keyboard');
  await tap(0);
  await expect(second).toContainText('Controller');
  // Each has the ring on whoever they were last time.
  await tap(0);
  await expect(second).toContainText('Sky FC is ready!');
  // A second thought.
  await tap(1);
  await expect(second).toContainText('Pick your team');
  await tap(0);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await expect(first).toContainText('Bo FC is ready!');
  await expect(page.getByRole('heading', { name: 'Bo FC against Sky FC' })).toBeVisible({ timeout: 30_000 });

  await page.reload();
  await page.getByRole('button', { name: 'Arcade' }).click();
  await page.getByRole('button', { name: '2 players' }).click();
  await expect(first).toContainText('Keyboard');
  await expect(second).toContainText('Controller');
});
