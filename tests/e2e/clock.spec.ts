import { expect, gameTime, realTime, test } from './test.ts';

// If these ever go at different speeds, things happen in another order than in the game, and every other test here says less than it seems to.
test('every clock of a page goes four times as fast, after a reload too, and real time is real', async ({ page }) => {
  /** How many of the page's seconds go into a real one, for each way it has of telling the time. */
  const speeds = () => page.evaluate(async () => {
    const pictures = () => new Promise<number>((done) => requestAnimationFrame(done));
    const read = async () => [Date.now(), await pictures(), performance.now(), Number(document.timeline.currentTime)];
    const before = await read();
    // The quickest of some, because a timer has to wait when the page is busy.
    let timer = 0;
    for (let i = 0; i < 3; i++) {
      const from = Date.now();
      await new Promise((done) => setTimeout(done, 1000));
      timer = Math.max(timer, 1000 / (Date.now() - from));
    }
    const [real = 0, ...others] = (await read()).map((now, i) => now - (before[i] ?? 0));
    return [timer, ...others.map((other) => other / real)];
  });
  const near = (speed: number) => Array.from({ length: 4 }, () => expect.closeTo(speed, 0));

  await page.goto('/?mute&quality=low');
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeFocused();
  await gameTime(page, 4000);
  expect(await speeds()).toEqual(near(4));
  await realTime(page, async () => expect(await speeds()).toEqual(near(1)));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Campaign' })).toBeFocused();
  await gameTime(page, 4000);
  expect(await speeds()).toEqual(near(4));
});
