# 060 hand-over

Written 28 December 2026 by the session that built the sound and the goal celebration. The owner has asked the
main session to carry on from here.

**Since then:** the celebration is in the game and the freeze is gone (see `docs/game/engine/gotchas.md`, "The game stops for a
moment"). What is said below about both is history.

**In short:** the sound is finished and in the game. The goal celebration is built but **not in the game yet**:
`src/game/play.ts` needs about eight lines, given below and tried out. On High it froze after a goal on this
computer. That is not solved, and it is the first thing to look at.

The owner's words about the celebration were "yes, needs MORE". They have not seen this version yet.

## What is there

| Part | State | Where |
|---|---|---|
| Sounds, music, crowd, and the page to choose them | In the game | `src/presentation/audio/`, `tools/audio/`, `docs/game/audio/` |
| The family's shouts | GOAL! plays in the game. Dunk, mega, rocket and win wait for their moves | `assets/audio/voice-shout-*.wav` |
| Bigger camera shake after a score | In the game already | `src/presentation/match/nudge.ts`, `effects.shake` |
| Score burst, fireworks, light beams, confetti rain, spark hit | Built, and in `/tools/library/` | `src/presentation/effects/` |
| Ball trail, and the show that sets everything off | Built, not connected | `src/presentation/match/trail.ts`, `show.ts` |
| Firework sound | Made and credited, played by the show | `content/audio/firework.json` |

All the numbers are in `content/config/effects.json`. `goal-confetti`, `kick-burst` and the graphics were made
by the 025 session.

## Connecting the show

These are the changes to `src/game/play.ts`, as tried in `temp/show/play.ts`:

```ts
import { createShow } from '../presentation/match/show.ts';

// after createNudge()
const show = createShow({ arena, camera, quality, onFirework: () => audio?.play('firework') });
scene.add(show.object);

// in onEvent(), after nudge.onEvent(event)
show.onEvent(event, match.state);

// in play(): slows only the match
const { steps, between } = stepper.advance(seconds * show.pace);

// in drawFrame(), after nudge.apply(), because fireworks are placed from where the camera is
show.draw(before, match.state, share, moved);

// in stop(), before viewport.dispose()
show.dispose();
```

- `show.draw` takes real seconds, and 0 while paused. Only the match slows down, not the effects.
- `show.pace` is 1, or 0.3 for half a second after a score. A second score starts that again and does not add
  to it. It stays 1 with reduced motion.
- The show makes the ball trails itself. Nothing else has to create `trail.ts`.
- Each score within 25 seconds of the last adds two fireworks, up to eight more. A new score drops the
  fireworks still waiting.
- It uses the event's `at`, never where the ball is after a score.
- `GOAL!` is still the plain `.banner` in `src/game/hud/hud.ts`. The big words were meant to replace it.

## The freeze after a goal

**What was seen:** at 1920x1080 on High, one long stall four or five frames after the first goal, then many
frames at half speed or slower. With no goal, every frame was on time. On Low, two goals in a row had no late
frame at all.

**On what:** Intel UHD Graphics 630, with other sessions keeping the processor at about 90% and the graphics
card at about 67%. Do not trust the exact numbers. Measure again when the computer is quiet.

| Run on High | Longest frame |
|---|---|
| No goal | 17 ms |
| One goal, two runs | 683 ms and 650 ms |
| Three goals within a second | 1617 ms |
| First goal, after the changes below | 2500 ms |

**The cause is not known.** What the measurements say:

- It is not the script: it took 1 to 2 ms in the frames that stalled, and about 5 ms in a normal busy one.
- The pitch alone takes the graphics card 14 ms of the 16.7 ms there are. Each effect adds about 1 ms or less.
  So High is nearly full before anything goes off, which may explain the slow frames but not the stall.
- Played one at a time, the first light beams stalled for 317 ms and the first fireworks for 567 ms. The second
  time the beams were fine, but the fireworks stalled again, for 1750 ms. Score burst, confetti and rain never
  took longer than 67 ms. This was before the changes below.

**Tried, without curing it:** each picture is now painted once and shared (`effects/shared/once.ts`), fewer
sparks in a firework, shorter spark tails, and more effects built and drawn once under the pitch when the show is
created (the end of `createShow`).

**Not tried:** a quiet computer; `renderer.compile()` while the game loads; drawing the first set in plain
sight behind the loading screen; a lower `game.pixelRatio` on High; making the pitch cheaper.

**To measure,** with `npm run dev` running. These are scratch files, and `temp/` is not kept by git:

```sh
node temp/show/cost.mjs         # frame times for two goals, on High and then Low
node temp/show/each.mjs         # each effect by itself, twice
node temp/show/gpu.mjs          # what each effect costs the graphics card
node temp/show/shoot.mjs goal   # pictures through a celebration. Also: hoop, long, shot
node temp/show/wired.mjs high   # the real game with temp/show/play.ts swapped in: scores a goal
```

They cut off live reload, except `shoot.mjs`. Without that, another session saving a file restarts the page.

## What was checked

- Types are clean, all 372 unit tests pass, and so do the browser tests for the library. The sound page's
  tests passed earlier, and nothing in that page has changed since.
- The connected copy scored a goal in the real game on High and on Low, with no errors. Only the start of the
  High celebration was caught in a picture. The rest was seen on the scratch page, in both arenas.
- `tests/e2e/play.spec.ts` has not been run with the show connected.
- There are no tests for `show.ts` or `trail.ts`.
- Nobody has watched it at full speed on a quiet computer, or heard the firework sound.

## Not finished

- Sprint dust and trail, and the glow for the super shot and Mega Dunk. Those two need the moves from 030.
- Volume and shake sliders in the game's own menu.
- Whether the ball can be seen all through the celebration. Confetti is solid, so the ball should show through
  it. Sparks and rings are see-through and can cover it for a moment.
- `docs/game/library/`: "In a match" says nothing is connected, and `adding.md` says there is nothing that
  follows the ball. Correct both when the show goes in.
- With the owner: choose the final sounds at `/tools/audio/`, and find out what made their daughter laugh.

**Sounds:** no files or credits are missing. These are ready, but nothing in the game plays them yet: charge,
combo, stumble, tackle, dunk, mega-dunk, rocket-kick, hype-full, multiball, countdown, countdown-go,
final-whistle, win, lose, menu-music. The owner chose "Sporty" for the menu music.

## Take care

- `voice-*` files are the family's own voices. They stay on this computer and are never shared.
- `temp/voice-originals/` holds the six DUNK! recordings from before they were trimmed. Keep it.
- `voice-shout-win-1.wav` is on disk but was taken out of the list by the owner. Do not put it back.
- Save in a tool on port 5280 writes the real files. Tests use their own copies.
