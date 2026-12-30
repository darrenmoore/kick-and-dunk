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

## Done when

- [ ] A full match holds 60 frames a second on her computer

## Done already, as 070-polish

- [x] Everything in [notes.md](notes.md), 29 December: the home screen, Settings, How to play, Practice, the Well done card and the pause menu
- [x] Who is playing is in the top left of the home screen, with their face
- [x] Changing the controls, for one person (020) and for each of two (100)
- [x] The passport and the hello of a country are in `tests/e2e/buttons.spec.ts`
- [x] A replay of a great goal, from beside the goal or the hoop, always skippable (055). 30 December: about three seconds, partly slow, and at most three in
      a match. From right behind the goal the fence was in the way. How it works is in `docs/game/camera/`. Whether it is fun is in [qa-1](../qa-1/README.md)
- [x] The ball can always be seen, also during a super move and the celebration (027, 060). 30 December: three matches (two, three and five a side) were drawn with
      and without the ball, over 5,000 pictures in play and 800 of those during a super. It was always in the picture, and never hidden in a super. A keeper who
      dived and held it had their head over it for a third of a second, so it shines through them now. That left two pictures in which it was hard to see, each
      gone in under a tenth of a second. After a score the camera leaves it on purpose, for whoever scored. The words on the screen were not measured
- [x] A Low of their own for the players, who only had fewer dots there (027). 30 December, ten players at 1280 by 720: 46 draws in place of 418, and about
      180,000 triangles in place of 284,000. From the camera of a match they look the same, and High did not change
- [x] The first goal and the first hoop of a match are as smooth as the tenth: the hoop stalled for under a tenth of a second (027). 30 December: it was the glow
      of the points under the words, painted for the first time. It is painted behind the loading picture now. The longest picture of the first hoop went from
      100 to 33 thousandths of a second on High, and from 50 to 33 on Low
- [x] A test that every arena piece can be built (027): `tests/unit/arena-build.test.ts`, 30 December. It found one thing: with no boats at all, the surfer
      of `sailing-boats` was nowhere
- [x] Measuring scripts that are still needed go from `temp/show/` to `scripts/` (027). 30 December: one, made new as `scripts/first-score.mjs`, because the old
      ones needed an old copy of the game. The frames a second with effects on are in `library-fps.mjs` already
