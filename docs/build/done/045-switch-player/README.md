# 045 Switch player

Take over a teammate that the computer is playing, as in other football games. Optional: whoever does not want it never notices it. **Done on
29 December 2026.** How it works: `docs/game/engine/README.md`, "Changing player".

**At the end:** three a side, the other team has the ball, she presses L1, and she is the teammate nearest to it.

The help to get to a pass (037) is there now, so ask the owner after a few matches whether they still miss this. It was a step of 040. Read first:
`docs/game/ai/`, `docs/game/engine/`, `docs/game/style/`, `src/game/input/seats.ts`.

## How it goes

A setting, "Change player":

| | What happens |
|---|---|
| **Off** | As now: she is always her own player. This is how it starts |
| **Button** | L1 takes over the teammate who is best placed: nearest to where the ball is going, and between it and their own goal |
| **By itself** | A pass to a teammate makes her that teammate, and L1 still works |

## Steps

- [x] A new action, `switch`, in `controls.json`: L1 on a gamepad, which does nothing in a match now, and a key in both keyboard presets
- [x] The best placed teammate, worked out in the simulation. Never the keeper, and never the one the other person is playing
- [x] The computer plays whoever she leaves, from that step on, and stops playing the one she takes
- [x] Her ring, name and the hints go along, with a quick line or puff from one to the other, so that she never loses herself
- [x] A small mark on the teammate that L1 would take
- [x] The help to the ball goes along: `MatchSetup.helped` has the ids of people, once for the whole match, and a pass to whoever she has just become must
      help her too
- [x] The setting, for each person, beside "Help to the ball" under Playing in Settings. Two people on one team can each have their own
- [x] The camera, "her" moments, the ending and the saved game all ask who she is. Find every place that thinks it never changes
- [x] `docs/game/ai/` and `docs/game/engine/`

## Decisions

- **Off to begin with.** Her own dressed-up player is the point for her, and a wrong press would take it away.
- With two a side there is only the keeper to change to, so the button does nothing and has no hint.
- At a kick-off she is her own player again.
- Scores count for whoever she was at that moment. The ending says what *she* did, whoever she was.
- It counts from the next match, as the help to the ball does: a match has to come out the same when it is played again.
- With the ball there is nobody to change to. Pass does that.
- L1 is `switch` in `controls.json`; on the keyboard V, or H for whoever has W, A, S and D.

## Watch out

- `recipe.people` and the saved commands go by the id of a player, for the whole match. A game with a switch must still be read right by
  `scripts/game.mjs` and played back right.

## Done when

- [x] A test: both on one team press at the same moment, and never get the same teammate
- [x] A test: a match with many switches is the same when played again from its commands
- [x] With it off, every match is exactly as before (a test plays the same match with and without it)
- The owner uses it in a match of five a side and never asks "where am I?": now in `../../active/qa-1/`
