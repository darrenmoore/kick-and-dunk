# Testing and measuring the engine

What deserves a test is in the `test` skill. This page is about how, for a match.

## In Node

`npx vitest run simulation` takes seconds. `tests/simulation/practice.ts` has what a test needs:

- `practice()`: a match with one player, `ann`, one ball and both ends to score in. Pass anything of `MatchSetup` to
  change it, and `plainArena({ … })` for another arena.
- `withBall()`, `put()` and `launch()` set up the moment. `ann` and `ball` are the match's own state, and a test may
  write to them.
- `play(seconds, command)` holds buttons down, `tap(button)` presses and lets go. Both return the events. `types()` and
  `only()` pick from them.

So a test reads as: put her somewhere, do something, check the events and the score.

- Get sizes and speeds from `cfg()` and the arena, or the test breaks each time the owner moves a slider.
- When you change a setting with `setCfg()`, put `resetCfg` in `afterEach`.
- One lucky shot proves little. For aim, reach and bounces, go over a grid of places, as "aim help" in
  `scoring.test.ts` does.
- `soak.test.ts` lets four players press anything in every arena, including the largest and the smallest, and looks for
  a ball that is stuck, outside or not a number. A new rule or element that can trap something belongs in it.

## Measure instead of guessing

Write a throwaway `temp/<name>/tests/<any>.test.ts` that imports `practice.ts`, prints a table and is run with:

```sh
npx vitest run --dir temp/<name> --reporter=verbose
```

Good questions for it: from where do shots go in, how long is she without the ball, how many steps until the press is
answered. Try the number you want to change with `setCfg()` in a loop, and give the owner the answer in their words.

For speed, time a few thousand steps with `performance.now()`, with ten players and three balls too. In play, the
tuning panel shows the longest step of the last moment, copying the state and the sounds included.

**Does the first goal or hoop of a match hold the game up?** `node scripts/first-score.mjs` plays the real game and puts the ball in eight times. If a picture takes
long, and neither our code nor anything new for the graphics card does, it is the browser painting something in the HUD for the first time: a glow, mostly. Show it once
in `showWordsOnce()` in `src/game/play.ts`, behind the loading picture.

To compare Node with a browser, play the same match in both and compare every step. A page can `import('/tests/simulation/bots.ts')` from the dev
server, but that does not watch `tests/` and gives the version it first saw, also of what that file imports. Copy what you need to `temp/<name>/`
first. Scripts that press buttons use `src/core/trig.ts` too: `Math.cos` differs in the last digit, and then so does the match.

## In the browser

These go in the address of the front page, such as `/?play&mute&debug&seed=1`. `src/game/setup.ts` reads
who, where and how long, `src/game/main.ts` the first, and `src/game/play.ts` the rest.

| Setting | What it does |
|---|---|
| `arcade` | Opens [Arcade's screen](../match/arcade.md) at once |
| `play`, `play=practice` | Starts a match, or practice, at once, without the front page. A match waits 2 seconds for the look round the arena, unless a key is pressed |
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
| `moves=none`, `moves=dodge,header` | Which [moves](README.md#moves) both teams have. Left out, all of them |
| `likes=dodge` | The move that their captain [likes best](../ai/README.md#the-moves-they-do). Left out, that of their country, or by luck |
| `assist=0`, `assist=0.6` | That much [quiet help](../ai/teams.md#quiet-help) all match, and nothing is remembered. Left out, it goes by the matches before |
| `keep` | Keeps this match as a [saved game](../match/saved-games.md) although a script is playing it |
| `mute` | No sound. It counts whatever it is set to, `mute=0` as well |
| `debug` | Opens the tuning panel, with the state as text and "Show what the ball hits" |

A still picture:

```sh
node scripts/screenshot.mjs "?play&mute&seed=1" my-picture --size=1280x720 --wait=1500
```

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

**To check that a match is the same on screen as in Node,** play one list of commands in both and compare
`JSON.stringify(match.state)`. In the page, `await import('/src/simulation/match.ts')` inside `page.evaluate()` gives
the real module. Make the commands once, with `createRandom()`, and hand the same list to both.

`npx playwright test match play controls settings` runs the browser tests of the game. They use ports and a folder that everybody
shares, so run them when nobody else is testing.

**To see what a person did,** read their match: `node scripts/game.mjs`. See [saved games](../match/saved-games.md).

**Browser tests fail in another place each time while somebody else edits `src/`.** Vite then reloads the page in the middle of a test. Run them again when
it is quiet, or with a scratch copy of `playwright.config.ts` whose Vite has `server: { hmr: false, watch: null }`. That is only for the tests of the game: those of
the tools have to notice what is saved.

What none of this tells you is whether it is fun. Hand it over as the `playtest` skill says.
