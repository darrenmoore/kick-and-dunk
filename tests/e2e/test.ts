import { expect, type Locator, type Page, test as base } from '@playwright/test';

export { expect, type Page };

/**
 * Every browser test plays this many times faster: the clock of the page, its timers, its animations and transitions, all of
 * them together, or things would happen in another order. Sound, the network and the presses of a test keep real time.
 * Where a second has to be a second: `test.use({ speed: 1 })` for a file or inside a `describe`, or `realTime()` for a moment. Say why.
 */
const SPEED = 4;

declare global { interface Window { playAt?(speed: number): void } }

/** These run in the page before any of its own code, after each reload too. */
function prepare() {
  // A browser hears every gamepad of this computer, so somebody who plays a match of their own would press things in here. A test that needs one brings its own.
  navigator.getGamepads = () => [];
  // Painting the outlines of the big letters takes seconds at the start of every match, and no test looks at them.
  CanvasRenderingContext2D.prototype.strokeText = () => {};
}
function hurry(speed: number) {
  const realNow = performance.now.bind(performance);
  let [changedAt, shownThen] = [0, 0];
  const clock = (real: number) => shownThen + (real - changedAt) * speed;
  window.playAt = (next) => {
    const real = realNow();
    [shownThen, changedAt, speed] = [clock(real), real, next];
  };
  performance.now = () => clock(realNow());
  // The time that comes with a picture is not the real one: it already goes as fast as the animations do, so it cannot be made faster here as well.
  const nextPicture = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (draw) => nextPicture(() => draw(performance.now()));
  for (const name of ['setTimeout', 'setInterval'] as const) {
    const start = window[name].bind(window) as (run: TimerHandler, wait?: number, ...rest: unknown[]) => number;
    Object.assign(window, { [name]: (run: TimerHandler, wait = 0, ...rest: unknown[]) => start(run, wait / speed, ...rest) });
  }
}

/** For whatever moves by CSS or by `animate()`: that has a clock of its own, which only the browser can hurry. It keeps to it after a reload. */
const hurried = new WeakMap<Page, { speed: number; move(speed: number): Promise<unknown> }>();

export const test = base.extend<{ speed: number }>({
  speed: [SPEED, { option: true }],
  context: async ({ context, speed }, use) => {
    await context.addInitScript(prepare);
    if (speed !== 1) await context.addInitScript(hurry, speed);
    await use(context);
  },
  page: async ({ context, page, speed }, use) => {
    if (speed !== 1) {
      const browser = await context.newCDPSession(page);
      await browser.send('Animation.enable');
      const move = (playbackRate: number) => browser.send('Animation.setPlaybackRate', { playbackRate });
      await move(speed);
      hurried.set(page, { speed, move });
    }
    await use(page);
  },
});

/** Plays this part as slowly as in the game, and then goes on as before. For presses in a rhythm, and for whatever has to happen quickly after one. Not across a reload. */
export async function realTime(page: Page, part: () => Promise<void>) {
  const usual = hurried.get(page);
  if (!usual) return part();
  const playAt = (speed: number) => Promise.all([usual.move(speed), page.evaluate((speed) => window.playAt?.(speed), speed)]);
  await playAt(1);
  await part();
  await playAt(usual.speed);
}

/**
 * Waits this long by the clock of the game, and for two pictures at least, or a quick press would fall between them. Use it in place of
 * `page.waitForTimeout()`, with the same number at every speed.
 */
export const gameTime = (page: Page, ms: number) => page.evaluate((ms) => new Promise<void>((done) => {
  const until = performance.now() + ms;
  let pictures = 0;
  requestAnimationFrame(function look() {
    if (++pictures >= 2 && performance.now() >= until) done();
    else requestAnimationFrame(look);
  });
}), ms);

/**
 * Waits for something that is only there for a moment. A usual `expect()` looks once a second after a while, which is four seconds of the game:
 * the word for a goal has come and gone by then.
 */
export const glimpse = (what: Locator, timeout = 15_000) => expect.poll(() => what.isVisible(), { intervals: [50], timeout, message: `${what} is seen` }).toBe(true);

/** Holds a key down for that long by the clock of the game. In place of `press(key, { delay })`. */
export async function holdKey(page: Page, key: string, ms: number) {
  await page.keyboard.down(key);
  await gameTime(page, ms);
  await page.keyboard.up(key);
}
