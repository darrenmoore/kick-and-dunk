# Library: hand-over

For whoever carries on with the game. Written 28 December 2026. How it all works is in
`docs/game/library/`; this is only where it stands.

## What works

- `/tools/library/`, linked from the front page: Animations, Effects and Graphics, with Play again, Loop, Slow
  and Game view. A link can go straight to one thing at one moment (`docs/game/library/adding.md`).
- Graphics: big words (Mega Dunk, Rocket Kick, Goal, Hoop, Long hoop), scoreboard with half, clock and wolf and
  dragon badges, combo pop-ups, Hype bar. "All together" shows them over the pitch as a match would.
- Effects made here: goal confetti and kick burst. The others in the folder are from the 060 session.
- The turntable and Game view of the character tool moved to `tools/shared/stand.ts`, so both pages use it.

## Not done

- **None of the graphics is in the game.** They are only on the library page. `docs/game/library/README.md`,
  "In a match", says how. 027 does the scoreboard and big words. The combo pop-ups and Hype bar have nothing to
  feed them until 030, and the clock until 050.
- **The big words are heavy.** At 1672x941 in Game view, frames a second, with other sessions using the whole
  processor:

  | nothing | big words | combo | Hype bar | scoreboard | all |
  |---|---|---|---|---|---|
  | 58 to 61 | 28 to 33 | 46 to 51 | 43 to 51 | 53 to 54 | 25 to 29 |

  Measure again on a quiet computer before changing anything: `node scripts/library-fps.mjs`. Combo and Hype
  were being shown again every second in that test, which a match does not do.
  Tried: letting the browser run the animations instead of setting their time for each picture (from 2 up to
  33), then moving the lightning as one drawing and dropping one blurred copy of the letters (no clear gain).
  Not tried: fewer layers for each letter (there are six), animating whole words instead of letters, fewer
  sparks (`effects.bigWords.sparks`), a smaller glow behind (`.aura`), or drawing the words once to a picture.
- **The owner has not said yet** whether the final look is right. They asked for more glow, more energy and a
  better Hype bar, with `mega-dunk.png` as the measure.
- Effects from 060 have not been looked at in Game view here.
- The combo points (+100 and so on) and trick names are made-up samples. 030 decides the real ones.

## Tests

- The two browser tests that failed at 18:18 were timeouts: `library-tool` (everything opens) and `arena-tool`
  (scenery switched off). Other sessions were saving source files, which reloads the test pages, and the
  computer was full. The library test was also too long, so it is now one test per tab. Both files then passed.
- Last full run of the browser tests: 17 passed, 1 failed. That one was the library's Animations test, out of time
  because it rebuilt every player for every animation. It now does each once, and the library tests then passed
  twice in a row. The full set has not been run again since that change, which was to the test only.
- Types and all 372 unit tests pass.

## Easy to trip over

- `Effect` and `createEffectPlayer` are used by the 060 files too. Change them together.
- `docs/game/library/gotchas.md`, above all: a CSS file that the dev server sends empty, and registries that
  import each other.
- `teams.json` has a new field, `badge`. A team without one stops the scoreboard.
- Sizes are in `cqw`. Without `container-type: size` on the layer, they follow the window instead.
