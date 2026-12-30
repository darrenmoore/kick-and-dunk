# 040 Teams and AI

Five against five, with the computer playing everyone who is not a person.

**At the end:** a full pitch of players who spread out, pass, shoot, defend and make mistakes.

Read first: `docs/game/engine/`, `docs/game/moves/`.

## Steps

- [x] Three a side, then five. Match types have two to five a side, and two people played five a side on 29 December (game 29)
- [x] Keepers that guard the hoop as well as the goal (029)
- [x] Teammates that find space (`space()` in `outfield.ts`) and call for the ball: "Here!" over whoever is free while a person has it
- [x] Computer teammates passed to the other side too often: 94 of 160 in game 29, five a side. The same line-up, with scripts for the two people, now loses
      about 1 in 5, and the computer alone 1 in 10
- [x] Any mix of people: one against the computer, two together against it, or one on each team (100)
- [x] A debug view of what each player is trying to do: "Show what the computer wants" in the tuning panel (`?debug`)
- [x] `docs/game/ai/` kept right: playing as a team, how to add a behaviour, how to read the debug view

## Left out

A separate AI tool: the debug view goes in the game. Switching to a teammate: that is 045.

## Done when

- [x] 100 fast matches finish with no errors, no stuck ball and goals at both ends. 29 December: 102, three and five a side on every level. Nobody touched the
      ball for 4 seconds at the longest
- [x] Players do not all chase the ball: at most two of a side go for it. `tests/simulation/ai.test.ts` watches it
- She can win on easy (owner): moved to `qa-1`
