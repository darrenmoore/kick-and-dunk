# Browser tests

In `tests/e2e/`, run with `npx playwright test <word>.spec`. They start their own server and page on ports 5290 and 3290, with their own players from
`tests/fixtures/`, so they never touch what is really saved. Two run side by side: more were slower, because they share one graphics card.

**They do not notice what is saved in the project while they run:** `tests/e2e/vite.config.ts` switches that off, or a page would reload in the middle of a
test. A file that no page has asked for yet still comes in its newest form, so half-finished code can still fail a test.

**Import `test` and `expect` from `./test.ts`,** never from `@playwright/test`. That is what gives a test the fast clock, and keeps out the gamepad of
somebody who is playing at the same time.

## The clock goes four times as fast

`tests/e2e/test.ts` speeds up the clock, the timers and the animations of the page together, so that things still happen in the same order. Nothing in
`src/` knows about it. `clock.spec.ts` checks that they all go equally fast.

It only shortens waiting. Loading a page and drawing take as long as ever, so a test is about a third shorter, not four times. When the browser draws
fewer than 40 pictures a second, a match plays slower than four times, but never differently, because a picture counts for a tenth of a second at the most.

| You need | Use |
|---|---|
| To wait for something on the screen | `expect(…)`, never a fixed wait |
| Something that is only there for a moment | `glimpse(what)`: `expect()` looks too seldom |
| Time to pass in the game | `gameTime(page, ms)`, not `page.waitForTimeout()` |
| A key held down | `holdKey(page, key, ms)`, not `press(key, { delay })`: 80 ms would be 320 in the game, and a tap turns into a hold |
| Presses in a rhythm, or a quick press after something | `realTime(page, async () => { … })` |
| A whole file in real time, such as sound, whose clock cannot be hurried | `test.use({ speed: 1 })`, with the reason |
| A match that begins | `await pressToStart(page)` from `scripts/press-to-start.mjs` |

## Does a test still catch mistakes?

Break the game on purpose, run the one test that should notice, and put the file back from a copy. Do this for a new kind of test, or after changing
`test.ts`, not for every change. On 30 December four such mistakes were caught at both speeds: a score kept by Again, a match that went on
behind a pause, tapping on that counted as a press, and a button that was too low.

## Address settings

These go in the address of the front page, such as `/?play&mute&debug&seed=1`. `src/game/setup.ts` reads
who, where and how long, `src/game/main.ts` the first, and `src/game/play.ts` the rest.

| Setting | What it does |
|---|---|
| `arcade` | Opens [Arcade's screen](../match/arcade.md) at once |
| `play`, `play=practice` | Starts a match, or practice, at once, without the front page. A match has a look round the arena first, and then waits until somebody presses something, [a script too](../match/README.md#a-match-waits-for-a-press) |
| `practice`, `practice=dodge` | The page with the [lessons](../training/README.md), or one of them at once |
| `play=practice&others` | Practice with somebody to get past and a keeper |
| `size=big` | Another [size of pitch](../match/arcade.md#pitch-size) |
| `ending=won`, `lost`, `drew` | Goes straight to that ending, without a match |
| `party=`, `dance=`, `words=`, `remember=`, `fanfare=` | With `ending`: [which one](../match/endings.md#look-at-one) |
| `campaign`, `at=japan`, `campaign=hello` | The tour round the world, from there, or [one page of it](../campaign/README.md#look-at-it) |
| `match=<id>` | Which match type |
| `seed=1` | The same luck every time. Left out, each game differs. Add `assist=0`, or help from earlier matches makes it another match |
| `arena=<id>`, `player=<id>` | Which. An id that does not exist gives the usual one, with no warning |
| `two=against`, `two=together` | [Two people](../match/arcade.md#two-people). Works with `ending` too. Nobody is asked: they have what they said last time if that is still there, or else the first has the keyboard and the second a gamepad |
| `against=<team>` | Who she plays against, with their captain. Works with `ending` too |
| `quality=low` | As on a slow computer |
| `view=close` | [How the camera follows](../camera/README.md), without remembering it |
| `difficulty=hard`, `minutes=0.5` | How good the computer is, and how long each half lasts. Only in a match |
| `style=japan`, `style=none` | [How the other team plays](../ai/teams.md). Left out, it is by luck |
| `moves=none`, `moves=dodge,header` | Which [moves](../engine/README.md#moves) both teams have. Left out, all of them |
| `likes=dodge` | The move that their captain [likes best](../ai/README.md#the-moves-they-do). Left out, that of their country, or by luck |
| `assist=0`, `assist=0.6` | That much [quiet help](../ai/teams.md#quiet-help) all match, and nothing is remembered. Left out, it goes by the matches before |
| `keep` | Keeps this match as a [saved game](../match/saved-games.md) although a script is playing it |
| `mute` | No sound. It counts whatever it is set to, `mute=0` as well |
| `debug` | Opens the tuning panel, with the state as text and "Show what the ball hits" |

## Pictures and scripted keys

A still picture:

```sh
node scripts/screenshot.mjs "?play&mute&seed=1" my-picture --size=1280x720 --start --wait=6000
```

`--start` starts the match, and `--wait` counts from then: the first 3.6 seconds are the countdown. In a script of your own that is `await pressToStart(page)` from
`scripts/press-to-start.mjs`.

**To play with scripted keys, stop the clock.** Otherwise a busy computer plays fewer steps between two keys and it
comes out differently each time. In `temp/<name>/play.mjs`, run with `node` from the repo root:

```js
import { chromium } from '@playwright/test';
import { GRAPHICS_CARD } from '../../scripts/graphics-card.mjs';

const browser = await chromium.launch({ args: GRAPHICS_CARD });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (error) => console.log(error.message));
  await page.clock.install({ time: 0 });
  await page.goto('http://localhost:5280/?play=practice&mute&debug&seed=1');
  await page.getByRole('img', { name: 'The game' }).waitFor();
  await page.clock.pauseAt(60_000);
  const frames = async (count) => { for (let i = 0; i < count; i++) await page.clock.runFor(1000 / 60); };

  await page.keyboard.down('ArrowRight');
  await frames(45);
  await page.screenshot({ path: 'temp/screenshots/running.png' });
} finally {
  await browser.close();
}
```

- A frame is about one step, not exactly. Look at what happened instead of counting.
- The text in the panel (`page.locator('pre')`) begins with the clock and the score in a match. It changes only a few times a second, so run some more frames before
  reading it. Its step time says 0 while the clock is stopped.
- Take a picture every few frames of a jump or shot. One picture never shows whether a move reads well.

## Does something hold the game up?

**Does the first goal or hoop of a match hold the game up?** `node scripts/first-score.mjs` plays the real game and puts the ball in eight times. If a picture takes
long, and neither our code nor anything new for the graphics card does, it is the browser painting something in the HUD for the first time: a glow, mostly. Show it once
in `showWordsOnce()` in `src/game/play.ts`, behind the loading picture.
