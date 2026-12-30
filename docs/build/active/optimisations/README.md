# Optimisations

The game is smooth on the computer she plays on, and opens quickly.

This was `070-polish`. On 30 December the owner kept only the optimisations here, and took the number away: it can be done at any time, best when nothing
else is half built. The rest has a place of its own: profiles that are teams in [teams](../../done/teams/README.md), how every screen looks in
[design](../design/README.md), and smaller wishes in [parked](../../parked/README.md).

## Optimisation pass

One pass over the whole game once everything is in it, run with Fable (the owner's choice).

- [ ] Measure first, on a quiet machine and on the computer she plays on: a full match with effects, at
      High and Low, in every arena. Write the numbers here
- [ ] Two a side on Low should hold 60, or close to it: 029 left this unmeasured, because the computer was never quiet
- [ ] Find what costs the most by switching parts off one at a time, then fix the biggest first
- [ ] Also check loading time, memory after several rematches, and the time one simulation step takes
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
- [ ] One full run with everything green. The last one, 7.5 minutes on 30 December, had 81 of 82: one test missed the look round the arena. It was mended, and then passed
      five times in a row
- [ ] The tests that depend most on timing, five times in a row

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
