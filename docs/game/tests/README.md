# Testing, for AI agents

How to find out quickly whether a change works. Whether something deserves a test, and how to write a good one, is in the `test` skill.

- [simulation.md](simulation.md): matches in Node. The first choice, because it needs no browser.
- [browser.md](browser.md): how the browser tests work, their 4x clock, and the address settings.
- [dos-and-donts.md](dos-and-donts.md): short rules, each with what goes wrong otherwise.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

## What to run

**For one change, only what it touches.** The owner has said that 20 minutes for a small change is not acceptable.

```sh
npm run check src/game/arcade/screen.ts        # the files you changed, or their folder
npm run check -- --dry src/game/arcade/        # only says what it would run
```

It runs the types, the unit tests that use those files, and **the one browser test that says most about them**. Which one is in `REACHES` in
`scripts/check.mjs`. Is another one closer to what you changed? Run that too: `npx playwright test arcade.spec -g "a gamepad is enough"`. Write `.spec`:
`play` alone also finds `replay` and `two-players`.

For colours, gaps and words, look at the screen as well: no test does that for you.

- **A bug or a rule needs two runs:** one that fails before the fix, and one that passes after it.
- **A green run counts until the code changes.** Do not repeat it to be sure.
- **All tests run once, at the end of a piece of work:** `npm run check -- --all`.
- **Failed? Run that one test again alone, once.** If it passes then, say so and name it. Never pass over it quietly.

One browser test does not find everything. That is what the full run at the end is for, so do not skip it.

## How long it takes

Measured on 30 December on the owner's computer, with the processor at 100% because of other work. On a quiet one it is quicker.

| | |
|---|---|
| `npm run check` for a menu file, or its colours | 60 to 66 s |
| `npm run check` for the ball: nearly half of all unit tests use it | 2 min 42 s |
| Types and related unit tests of a menu file | 3 to 19 s |
| All unit tests | about 75 s, and up to 3 minutes on a busy computer |
| One browser test | 3 to 65 s, mostly 10 to 40 |
| All browser tests | 7.5 min |
| `npm run check -- --all` | 9.5 min |

Much slower than this? Do not start it again. Look first for what else is running: [gotchas.md](gotchas.md#everything-is-slow).

## What tests can and cannot tell you

| They can | They cannot |
|---|---|
| Whether the rules, the score and the clock are right | Whether it is fun, or fair for an eight-year-old |
| Whether a match with the same seed plays the same again | Whether a move looks good. Take a picture every few frames, and look |
| Whether every page has a way back, and buttons big enough and far enough apart | Whether a page is pretty, or she knows what to press |
| Whether a sound comes out | Whether it is nice, or too loud |
| Whether a pretend gamepad works | How a real one feels, on the sofa in front of the TV |
| Whether saving and loading keep everything | How smooth the game is: a test browser draws far fewer pictures a second |

For the right-hand side, hand it over as the `playtest` skill says.
