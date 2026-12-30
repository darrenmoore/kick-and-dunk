# 060 Effects and sound

**Finished 2026-12-29.** The aim arrow, and looking whether the ball is ever hidden by a super move, went to `../../parked/README.md`.
What only the owner can say is in `../initial/PROGRESS.md`.

The glow, the noise and the celebrations.

**At the end:** scoring feels like an event. `/tools/audio/` plays any sound and `/tools/library/` any effect.

**Where we are:** the owner asked for the sound early, so it is built, has its page, and the family's shouts
are recorded. 027 and 029 put it all in the game, with the celebration, the title and the endings.
[PROGRESS.md](PROGRESS.md) is how it was handed over then.

**Made, and waiting for something to use it:**

| For | Sounds | Graphics |
|---|---|---|
| 050, Multiball | `multiball` | |

Every effect is in use.

Read first: `docs/game/audio/`, `docs/game/library/`, `docs/game/engine/` (events), `docs/game/tools/`.

## The pages

- `/tools/audio/`: a button for each moment (kick, bounce, flick, dunk, goal), a few choices of sound for
  the big ones, sliders, and whole moments such as a super goal.
- `/tools/library/` (025): every effect, close up or as in a match. Do not build a page of our own: a new
  file in `src/presentation/effects/` shows up there by itself.

## Steps

- [x] Ball trail, kick and wall impacts, goal and hoop celebration
- [x] The celebration in the match, without the freeze (027)
- [x] Dust and trails for running and tackles, super shot and Mega Dunk glow (030, 057). No aim arrow yet
- [x] Kick, bounce, rim, net, whistle, crowd, goal horn, combo sounds
- [x] Music, with separate volumes for music, effects and crowd, and mute
- [x] `docs/game/audio/`: how a moment becomes a sound, how to add one, gotchas
- [x] Record our own shouts in the page
- [ ] Pick the sounds and music (more of it since [music](../music/README.md)) together at `/tools/audio/` (owner)
- [x] The match plays them, and the crowd reacts to goals
- [x] The volume sliders and mute in the game's own menu
- [x] Reduced motion, camera shake slider
- [ ] Keep `docs/game/library/` right: how an event becomes an effect, anything new about making one

## Decisions

- Real recordings for the ball and crowd, home-made sounds for combos and supers, all saved in the project.
  No sound library: the browser plays them itself, and `scripts/sound/` makes ours.
- Small versions of the key cues (a kick sound, a goal flash) go in as 020 to 050 need them. This folder
  makes them good.

## Done when

- [ ] The ball is never hidden, even with everything going off
- [x] Turning effects down changes nothing about the result
- [ ] The goal celebration gets a reaction (owner)
