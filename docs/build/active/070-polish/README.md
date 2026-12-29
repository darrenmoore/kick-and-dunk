# 070 Polish

Whatever watching her play tells us to fix. Fill this in from the play sessions in
`../initial/PROGRESS.md`.

Read the `docs/game/` folder for whatever you are polishing, and correct it if it is wrong.

## Likely

- [ ] Better-looking players: more detail in code, or real 3D models
- [ ] Changing the controls
- [ ] Smooth on whatever computer she plays on
- [ ] Playing on another device in the house
- [ ] More crazy arenas, using the boost pads and barriers (or leave it for `../../parked/110-more-arenas/`)

## Left over from folders that are finished

- [ ] A replay of a great goal, from behind the goal or beside the hoop, always skippable (055). `src/game/saved/` can already play a match again
- [ ] Photo button on the pause card: turn round the frozen match and save a picture (055)
- [ ] An aim arrow, if she seems to need one (060)
- [ ] The ball can always be seen, also during a super move and the celebration (027, 060). Without supers it was checked in 057
- [ ] A Low of their own for the players, who only have fewer dots there now (027)
- [ ] The first goal and the first hoop of a match are as smooth as the tenth: the hoop stalled for under a tenth of a second (027)
- [ ] A test that every arena piece can be built: none calls a piece's `build()` (027)
- [ ] Measuring scripts that are still needed go from `temp/show/` to `scripts/` (027)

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
- Players are most of the draw calls, about 390 of 420, because each part is drawn again for its outline
  and its shadow.
- Drawing fewer pixels helped the most: three quarters of the resolution held 60.

## Done when

- [ ] A full match holds 60 frames a second on her computer
- [ ] She asks to play it again (owner)
