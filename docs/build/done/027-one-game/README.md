# 027 One game

**Finished 2026-12-29.** The four small things left (speed, players on Low, a test for each arena piece, the measuring scripts) went to `../../active/070-polish/`.
What only the owner can say is in `../../active/initial/PROGRESS.md`.

The engine, the sound, the effects and the library were built side by side by different agents. This makes
them one game that feels like it was made by one person, before anything is added on top.

**At the end:** press Play, score, and get the whole celebration, smoothly: confetti, light, shake, slow
motion, big words, horn, crowd and her own "GOAL!". Nothing in the project is written twice.

Read first: `docs/game/engine/`, `docs/game/audio/`, `docs/game/library/`, and the hand-over in
`../060-effects-and-sound/PROGRESS.md`, which has the lines that connect the celebration and all that is known
about the freeze.

## How the parts fit

```text
keys, gamepads ─→ commands ─→ simulation ─→ state ──→ drawing
                                        └─→ events ─→ sounds, effects, big words, net and board
```

- The simulation knows about none of the others. Everything to the right only listens.
- An event is turned into something to hear in one place, and into something to see in one place. A new sound
  or effect is a new file and one line there.
- What is tuned in a tool is what plays in the match: the same files, never a copy.

## Steps

- [x] Take over from the sound and library sessions: read their notes, run every test, look at every page
- [x] Find the freeze after a goal on High. Start on a quiet computer with the scripts in `temp/show/`, then try
      what the hand-over lists as not tried
- [ ] Leave room for it: the pitch alone uses about 14 of the 16.7 ms a frame has on High at 1920x1080 on this
      computer. Make the floor and glows cheaper, or draw fewer dots. The big pass is still 070
- [x] The score show and ball trail in the match, with tests that they change nothing about the result
- [x] The real scoreboard and big words from `src/presentation/graphics/`, in place of the plain ones. The big
      words halve the frame rate as they are: `../025-library/PROGRESS.md` says what to try
- [x] Browser tests that pass every time. Several browsers at once overload the graphics card, and
      `controls.spec.ts` can miss her running because she has already reached the wall
- [x] One place for how strong everything is: volumes, effects, shake, reduced motion. In the pause menu,
      remembered on that computer
- [ ] Quality Low or High in the same menu, treating arena, effects and players alike. It is there; players have no Low of
      their own, only fewer dots
- [x] The four tool pages share one way of keeping unsaved work safe, instead of a copy each
- [x] A new player or arena shows up in the game after a refresh
- [ ] Tests for what the reviews found nothing checks: teams, line-ups, key names, and that every arena piece
      can be built. Only the last is missing: no test calls a piece's `build()`
- [x] `docs/game/` read through once as a whole, and corrected

## Left out

Anything new to play with. Clock, Hype and combos have graphics waiting, but nothing to feed them until 030
and 050, so they stay off the screen.

## Done when

- [ ] The first goal of a match is as smooth as the tenth, on High and Low, measured on a quiet computer. The first hoop still
      stalled for under a tenth of a second when last looked at
- [ ] Nothing still needed is only in `temp/`, which git ignores, such as the measuring scripts in `temp/show/`.
      The family's untrimmed recordings are now in `keepsakes/`
- [ ] The ball can be seen all the way through the celebration
- [x] Turning effects, sound and quality down changes nothing about the result
- [x] Every sound, effect and graphic is either in the game or listed in the folder that will use it (060 has the list)
- [ ] The goal celebration gets a reaction (owner)
