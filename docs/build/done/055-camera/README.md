# 055 Camera

**Finished 2026-12-29.** The replay of a goal and the photo button went to `../../active/070-polish/`.
What only the owner can say is in `../../active/initial/PROGRESS.md`.

The world is fully 3D, but a match is seen from one place that never moves. Make the camera part of the fun.

**At the end:** the view leans in with the play, she can pick how she likes to see it, and big moments are
shown from close up. All of it can be tuned while playing.

Read first: `docs/game/arena/`, `docs/game/engine/`, `docs/game/match/` (the endings already use other cameras),
`docs/game/showcase/` (what goes wrong with low, close cameras).

## What is there now

- `aimArenaCamera()` in `src/presentation/arena/camera.ts` puts the camera where the arena file says. The game and
  the tools use it, and it stays the starting point for everything here.
- `src/presentation/match/nudge.ts` slides the view a little for a hard kick or a score.
- `src/game/ending/` has its own cameras for the end of a match.

## Views

A view is one file and one entry in a list, like arenas and moves, so another can be added later.

| View | What it does | |
|---|---|---|
| Whole pitch | As now: nothing moves | For anybody who feels sick, and the one used with less movement |
| Follow | Slides with the ball and comes a little closer, wider again when the play is spread out | Probably the usual one. Try it first |
| Close | Nearer and lower, following her player with the ball kept in view | Looks best, hardest to play |

She changes view in Settings and with one key or button during a match, and it is remembered. That button is an
action like the others, so it can be changed in Controls. The right stick can look around a little and springs back.

## Big moments

- [x] Before kick-off: a short sweep over the arena, down to the players. Any button skips it
- [x] Goal or hoop: a moment close up on whoever scored, then back before the kick-off
- [x] Super shot and Mega Dunk (030): a quick push in, with the slow motion
- [ ] A replay of a great goal, from behind the goal or beside the hoop. Last, and only if the rest feels good:
      it needs the last few seconds of the match kept. Always skippable
- [ ] Photo button on the pause card: turn round the frozen match and save a picture

## Steps

- [x] The list of views, with Whole pitch as it is now, and Follow. Numbers in `content/config/camera.json`
- [x] Sliders in the live tuning panel: how closely it follows, how near, how fast, how far ahead of the ball
- [x] The setting and the button, and Close
- [x] The big moments, one at a time
- [x] Every arena: scenery that is only painted for the usual view must not show its edges. The limits are worked out from the arena file
- [x] `docs/game/camera/`: how to add a view, gotchas

## Rules

- The camera only looks. It never changes a match, and "right" on the stick is always right on the screen, so a
  view never turns round to the other side during play.
- The ball and her player are always in the picture, even for the longest pass or highest throw.
- It moves smoothly and never jumps while she is playing. No tilting. With less movement on, it stays still.
- Nothing close up while the ball is in play: she has to see it to play.
- Two players on one screen (100) need a view that keeps both in, so views are given a list of who must be seen.
- A closer view shows bigger players, which costs more to draw. Measure before and after.

## Done when

- [x] A test plays whole matches and finds the ball and her player inside the picture at every step, in every view
- [x] Changing view during a match does not change its result
- [x] Every arena looked at in every view, wide and squarer windows
- [ ] She has a favourite view, and nobody feels sick (owner)
