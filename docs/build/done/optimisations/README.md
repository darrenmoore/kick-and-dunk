# Optimisations

Closed by the owner on 31 December 2026: nothing measured was too slow. Not measured on the TV, which is in [qa-1](../../active/qa-1/README.md). If something
feels slow there, go on from "Find what costs the most" below.

The game is smooth on the computer she plays on, and opens quickly.

This was `070-polish`. On 30 December the owner kept only the optimisations here, and took the number away: it can be done at any time, best when nothing
else is half built. The rest has a place of its own: profiles that are teams in [teams](../../done/teams/README.md), how every screen looks in
[design](../../done/design/README.md), and smaller wishes in [parked](../../parked/README.md).

## Optimisation pass

One pass over the whole game once everything is in it, run with Fable (the owner's choice).

- [x] Measure first, on a quiet machine, in every arena, at High and Low: the table below
- [ ] The same on the TV, through Sunshine and Moonlight, with everything a real match has going on (owner)
- [x] Two a side on Low should hold 60, or close to it: 029 left this unmeasured, because the computer was never quiet. It holds it easily
- [x] Also check loading time, memory after several rematches, and the time one simulation step takes. Below

**Measured on 31 December, at night, on this PC (Intel UHD 630),** with `node scripts/frames.mjs`: four seconds in every arena, just after the start of a match. 60 a second
needs less than 16.7 ms for a picture. Each number is that of the slowest arena:

| | High, usual | High, slowest 1 in 20 | Low, usual | Low, slowest 1 in 20 |
|---|---|---|---|---|
| Two a side, 1280 by 720 | 6.0 ms | 8.0 ms | 4.9 ms | 6.9 ms |
| Two a side, 1920 by 1080 | 9.0 ms | 15.5 ms | 6.2 ms | 8.9 ms |
| Five a side on the Big pitch, 1920 by 1080 | 10.6 ms | 15.7 ms | 7.8 ms | 10.7 ms |

- **A match from Arcade is there 2.8 seconds after Play, and 2.4 the next time.** About one second of it paints the comic letters, and the rest is mostly the graphics card
  getting ready. The title takes about half a second.
- **Memory:** 22 MB after the first match and 25 after the seventh, with as many elements and listeners.
- **One step of a match** takes about a tenth of a millisecond, the computer's players included: 40 matches in 44 seconds.

So nothing is slow enough to change the code for. The steps below are for when something feels slow on the TV, and a goal with all its fireworks was not in these four seconds.

- [ ] Find what costs the most by switching parts off one at a time, then fix the biggest first
- [ ] Measure again the same way. Undo anything that made the code harder to read for no real gain
- [ ] Compare pictures from before and after: it must look the same on High

Where to look first, from 010, on this PC's Intel UHD 630 with ten players at 1672x941:

- The arena took more of each frame than the players. The floor was the dearest single part, then
  overlapping see-through layers such as glows.
- On High, players are most of the draw calls, about 390 of 420, because each part is drawn again for its outline
  and its shadow. On Low they are about 46 since 30 December.
- Drawing fewer pixels helped the most: three quarters of the resolution held 60.

## Quicker checks

Checking one small change should take about a minute. On 30 December one menu style file went from 4 min 45 s to 66 s, with the processor at 100%. How testing works now is in
[docs/game/tests](../../../game/tests/README.md).

- [x] The clock of the browser tests goes four times as fast. All of them: from 17 to 21 minutes down to 7.5, with a quicker start
- [x] `npm run check` starts one browser test for a small change
- [x] Saving a file in another session does not reload the page of a test any more
- [x] One full run with everything green. 31 December: 2,398 unit and match tests and 84 browser tests, all in 7 min 45 s
- [x] The tests that depend most on timing, five times in a row. 31 December: `clock`, `match-start`, `match`, `one-keyboard`, `camera` and `replay`, 120 of 120

## Done when

- [ ] A full match holds 60 frames a second on her computer

## Done already

- [x] A Low of their own for the players, who only had fewer dots there (027). 30 December, ten players at 1280 by 720: 46 draws in place of 418, and about
      180,000 triangles in place of 284,000. From the camera of a match they look the same, and High did not change
- [x] The first goal and the first hoop of a match are as smooth as the tenth: the hoop stalled for under a tenth of a second (027). 30 December: it was the glow
      of the points under the words, painted for the first time. It is painted behind the loading picture now. The longest picture of the first hoop went from
      100 to 33 thousandths of a second on High, and from 50 to 33 on Low
- [x] Measuring scripts that are still needed go from `temp/show/` to `scripts/` (027). 30 December: one, made new as `scripts/first-score.mjs`, because the old
      ones needed an old copy of the game. The frames a second with effects on are in `library-fps.mjs` already
