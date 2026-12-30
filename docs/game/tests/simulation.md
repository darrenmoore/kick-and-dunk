# Matches in Node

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

## The same match in Node and in a browser

To compare Node with a browser, play the same match in both and compare every step. A page can `import('/tests/simulation/bots.ts')` from the dev
server, but that does not watch `tests/` and gives the version it first saw, also of what that file imports. Copy what you need to `temp/<name>/`
first. Scripts that press buttons use `src/core/trig.ts` too: `Math.cos` differs in the last digit, and then so does the match.

**To check that a match is the same on screen as in Node,** play one list of commands in both and compare
`JSON.stringify(match.state)`. In the page, `await import('/src/simulation/match.ts')` inside `page.evaluate()` gives
the real module. Make the commands once, with `createRandom()`, and hand the same list to both.

**To see what a person did,** read their match: `node scripts/game.mjs`. See [saved games](../match/saved-games.md).
