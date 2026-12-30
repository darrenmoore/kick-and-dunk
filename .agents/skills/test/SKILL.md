---
name: test
description: Decide whether a change needs a test, and write tests that can really fail. Use before writing or changing any test, and when fixing a bug in rules, scoring, movement, the ball, AI or the server.
---

# /test

## What gets a test

| Change | Test |
|---|---|
| Scoring, rules, clock, possession, combo, moves, ball, AI | Yes, on the simulation, in Node |
| Loading, saving or checking JSON; server routes | Yes |
| A bug fix in any of those | Yes, and see it fail before the fix |
| A dev tool | One browser smoke test per tool: change something, save, reload |
| Colours, layout, text, particles, camera, "does it feel good" | No. Look at it (`playtest`) |

## How

1. Write down what should happen, from the roadmap or the owner, not from reading the code. A test
   copied from the code's behaviour also copies its bugs.
2. Write the test and watch it fail for the right reason.
3. Make it pass, then tidy up.

Simulation tests set a seed, send input commands, step a fixed number of ticks and check the state or
the events:

- Never use the wall clock, a sleep or an unseeded random number.
- Check outcomes a player would notice (the score is 1, the ball is in play), not internal calls.
- Compare positions within a tolerance, never exactly.
- Test the edges: the ball crossing a line in a single step, a goal on the final tick, a hoop entered
  from below, the same crossing not scoring twice.
- One behaviour per test, named after it: `counts a hoop only when the ball drops through`.
- No `if` or `try` in a test body, and no code in `src/` that exists only for a test. The dev-only
  test bridge in the roadmap is the one exception.

## Running

What to run for a change, how long it takes, and how the browser tests work: `docs/game/tests/README.md`. In short:

- **One change: only what it touches.** `npm run check <files you changed>`, about a minute for a menu. For a bug or a rule, one run that fails before the fix and one that passes after it.
- **All browser tests once, at the end of a piece of work,** never for each change.
- A test of the simulation that passes and then fails with nothing changed is a real bug in the seeding or the stepping. Do not re-run it until it is green.
