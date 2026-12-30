import { expect, gameTime, glimpse, holdKey, realTime, test } from './test.ts';
import { pressToStart } from '../../scripts/press-to-start.mjs';

test('a match ends, Again starts again from nothing, and there is a way back to the menu', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  const score = page.getByRole('status').filter({ hasText: 'Blue' });
  const result = page.getByRole('img', { name: /^(You win|Try again|So close)/ });
  const again = page.getByRole('button', { name: 'Again', exact: true });
  const other = page.getByRole('button', { name: 'New match' });

  // She does nothing at all, so whoever scores first against her keeper wins it soon after time is up.
  // Without the quiet help, which would make them slower each time she loses.
  await page.goto('/?arcade&minutes=0.05&difficulty=hard&seed=8&assist=0&quality=low');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(score).toHaveText('Blue 0, Red 0');
  await pressToStart(page);
  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(result).not.toHaveAccessibleName(/Blue 0, Red 0/);
  await expect(score).toHaveCount(0);

  await expect(other).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(again).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(score).toHaveText('Blue 0, Red 0');
  await expect(result).toHaveCount(0);
  // A whole match again, and not the golden goal that the last one ended in.
  await expect(page.locator('.scoreboard .period')).toHaveText('Time left');
  await expect(page.locator('.scoreboard .time')).toHaveText('00:03');
  await pressToStart(page);

  // Straight away, or it would have been quiet for long enough before she taps.
  await glimpse(result, 60_000);
  // Space is for running too, and she has not noticed yet that it is over. It presses a button only after a rest.
  await realTime(page, async () => {
    for (let tap = 0; tap < 15; tap++) {
      await holdKey(page, 'Space', 60);
      await gameTime(page, 140);
    }
    await expect(other).toBeFocused();
  });
  await gameTime(page, 1500);
  await expect(again).toBeEnabled();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await expect(score).toHaveText('Blue 0, Red 0');
  await pressToStart(page);

  await expect(result).toBeVisible({ timeout: 60_000 });
  await expect(other).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeFocused({ timeout: 30_000 });
  // The styles of the match stay loaded. They once put every card's picture on top of its words.
  const where = page.getByRole('button', { name: /^Where/ });
  const [picture, words] = await Promise.all([where.locator('.picture').boundingBox(), where.getByText('Where', { exact: true }).boundingBox()]);
  expect(picture && words && picture.y + picture.height <= words.y + 1).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Who are you?' })).toBeVisible({ timeout: 30_000 });
  expect(errors).toEqual([]);
});

test('while it is paused the clock and the score stand still, and go on from there, in golden goal too', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => { navigator.getGamepads = () => []; });
  await page.goto('/?play&mute&debug&minutes=0.1&difficulty=easy&style=none&seed=8&assist=0&quality=low');
  const state = page.locator('.tuning pre');
  const clock = async () => {
    const [, phase, seconds, golden, score] = /^clock: (\S+) +([\d.]+) s( +golden)? +(\S+)/.exec(await state.innerText()) ?? [];
    return { phase, seconds: Number(seconds), isGolden: golden !== undefined, score };
  };
  const rest = page.getByRole('heading', { name: 'Having a rest' });
  const pauseAndGoOn = async (way: 1 | -1) => {
    await page.keyboard.press('Escape');
    await expect(rest).toBeVisible();
    // The text is written only a few times a second.
    await gameTime(page, 500);
    const stopped = await clock();
    expect(stopped.phase).toBe('play');
    await gameTime(page, 3000);
    expect(await clock()).toEqual(stopped);
    await page.keyboard.press('Escape');
    await expect(rest).toHaveCount(0);
    const gone = async () => ((await clock()).seconds - stopped.seconds) * way;
    await expect.poll(gone, { intervals: [50] }).toBeGreaterThan(0);
    // Had it gone on behind the card, more than the three seconds would be missing.
    expect(await gone()).toBeLessThan(2);
    expect(await clock()).toMatchObject({ isGolden: stopped.isGolden, score: stopped.score });
  };

  await pressToStart(page);
  await expect.poll(async () => (await clock()).phase, { timeout: 40_000, intervals: [100] }).toBe('play');
  await pauseAndGoOn(-1);
  await expect.poll(async () => { const { phase, isGolden } = await clock(); return isGolden && phase === 'play'; }, { timeout: 30_000, intervals: [100] }).toBe(true);
  await pauseAndGoOn(1);
});

test('two quick presses of Arcade open one page and two of Play start one match, and nothing else can be chosen meanwhile', async ({ page }) => {
  await page.goto('/?mute&quality=low&seed=1');
  const arcade = page.getByRole('button', { name: 'Arcade' });
  await arcade.evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
    document.querySelectorAll<HTMLButtonElement>('.front .more button').forEach((each) => each.click());
  });
  await expect(page.getByRole('button', { name: '1 player' })).toBeFocused();
  await expect(page.locator('#menu > section')).toHaveCount(1);
  await page.getByRole('button', { name: '1 player' }).click();
  await page.getByRole('button', { name: 'That is me!' }).dblclick();
  // The second click is not an answer to the next question.
  await expect(page.getByRole('heading', { name: 'Pick your colours' })).toBeVisible();
  await page.getByRole('button', { name: 'Blue', exact: true }).dblclick();
  await expect(page.getByRole('heading', { name: 'Pick your badge' })).toBeVisible();
  await page.getByRole('button', { name: 'Wolf' }).dblclick();
  await page.getByRole('button', { name: 'That is us!' }).dblclick();
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeFocused({ timeout: 30_000 });
  await expect(page.locator('.arcade-setup')).toHaveCount(1);
  await expect(arcade).toHaveCount(0);

  await play.dblclick();
  await expect(page.getByRole('status').filter({ hasText: 'Flash FC' }).first()).toBeAttached({ timeout: 30_000 });
  // Another one would come behind a wipe of its own.
  await gameTime(page, 3000);
  await expect(page.locator('.play')).toHaveCount(1);

  // Stopping it is back to where it was chosen.
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Having a rest' }).waitFor();
  await page.getByRole('button', { name: 'Stop playing' }).click();
  await expect(play).toBeFocused({ timeout: 30_000 });
});

test('Space held down from running does not press the button of a card that opens', async ({ page }) => {
  await page.goto('/?play&mute&quality=low&seed=1');
  const rest = page.getByRole('heading', { name: 'Having a rest' });
  await expect(page.getByRole('status').filter({ hasText: 'Blue' }).first()).toBeVisible({ timeout: 30_000 });
  await pressToStart(page);
  await page.keyboard.down('Space');
  await page.keyboard.press('Escape');
  await expect(rest).toBeVisible();
  // Down again without having been up is how a held key repeats.
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await gameTime(page, 500);
  await expect(rest).toBeVisible();
  await page.keyboard.press('Space');
  await expect(rest).toHaveCount(0);
});

for (const [width, height] of [[1920, 1080], [1024, 768]] as const) {
  test(`the Hype bar, the hints and the scores all have their own place at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?play&mute&quality=low&seed=1');
    const score = page.getByRole('status').filter({ hasText: 'Blue' }).first();
    await expect(score).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.hint').first()).toBeVisible();
    const boxes = await Promise.all([page.locator('.hype-bar'), page.locator('.hints'), score].map((thing) => thing.boundingBox()));
    boxes.forEach((one, i) => {
      if (!one) throw new Error(`Number ${i} is not to be seen`);
      expect(one.x).toBeGreaterThanOrEqual(0);
      expect(one.x + one.width).toBeLessThanOrEqual(width);
      expect(one.y + one.height).toBeLessThanOrEqual(height);
      for (const other of boxes.slice(i + 1)) {
        const apart = !other || one.x + one.width <= other.x || other.x + other.width <= one.x || one.y + one.height <= other.y || other.y + other.height <= one.y;
        expect(apart, `number ${i} lies on another`).toBe(true);
      }
    });
  });
}
