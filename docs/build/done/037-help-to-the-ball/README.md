# 037 Help to the ball

**Built.** What still has to be tried is in [qa-1](../../active/qa-1/README.md), so tick it there.

When a pass or a throw is meant for you, you get to it.

**At the end:** the keeper throws the ball to her, a ring on the ground shows where it is going, and running roughly that way is enough to get it.

Read first: `docs/game/engine/` (gathering, passes), `docs/game/ai/`, and `src/simulation/moves/chase.ts`, which already runs to where a ball *will be*.

## What is wrong now

The owner after playing with their daughter, 29 December: when the goalie or a player passes, it is sometimes hard to get to the ball.

Their matches say the same (`node scripts/passes.mjs 28 29 30`):

- **Game 28, two a side,** where the only one a keeper can throw to is the person: 22 throws, 11 reached them and 11 went to the other side.
  When Mali did get one, it took 1.4 seconds in the middle, and 3.9 at worst.
- **The ball was loose for about 40% of play** in all three matches, and both people pressed Pass again and again to get it.
- **Game 29, five a side:** 160 passes arrived and 94 went to the other side. Many of those were by the computer: that part is for 040.

Today a ball is taken only within 0.8 m (`game.player.gatherReach`), nothing shows where it will come down, and nothing helps with the way there.

## How it works

1. **The ball knows who it is for.** `planPass()` already chooses a teammate, and then forgets. For a keeper's long kick it is whoever can get there first.
2. **A ring on the ground** where that person will meet the ball, in their own colour, that closes as the ball comes. Only for people.
3. **Lock on.** Steering roughly towards the ball, or not at all, takes them to that place. Steering clearly somewhere else lets go at
   once, as Wall Run does (`letGoDegrees`). Never faster than they can run.
4. **The pass helps as well:** a little ahead of somebody who runs, and not harder than they can take.
5. **A loose ball that is for nobody** gives a weaker pull, and only close by.

## Steps

- [x] `scripts/passes.mjs`: for a saved game, how many passes got to each person, and how long it took. It counts all passes by their side, because a saved
      game does not say who one was for
- [x] The ball remembers who it is for, until somebody has it. Not in a saved game: a replay shows no ring
- [x] Lock on for that person, with the numbers in `game.json` under `receive`, and sliders in the tuning panel
- [x] The ring on the ground, looked at in a match with ten players and two people. Two rings at once cannot happen with one ball
- [x] Keepers throw to where somebody will be. They looked for one who is free already. A long kick is for nobody, so it has no lock
- [x] A little pull to a loose ball close by
- [x] In Settings: "Help to the ball", on or off. On to begin with
- [x] `docs/game/engine/`: how it works, and what lets go of it

## From the matches, not asked for

- [x] **Safe at kick-off.** The ball was tackled away within a second of the whistle in 4 of 11 kick-offs in game 28, and 3 of 16 in game 29. Nobody may
      tackle for the first second now (`tackle.kickOffSafe`)

## Left out

Switching to another player (045). Better passing by the computer (040).

## Decisions

- Both people get the same help, also against each other. It is not the quiet help of 035, which is for whoever is losing.
- It helps to get to the ball. It does not stop anybody else from getting there first.
- The computer does not get it: it already runs to where the ball will be.

## Done when

- [x] A test: a keeper's throw with nobody near gets to a clumsy player at least 9 times in 10 (`tests/simulation/receive.test.ts`)
- [x] A test: steering away lets go at once, and holding the stick still takes them there
- To be tried, in qa-1: it never feels as if somebody else is steering (owner)
- To be tried, in qa-1: in their next matches two a side, at least 3 in 4 throws from the keeper arrive. It was 1 in 2 in game 28. Played again with the same
  sticks and the help, 24 of 27 throws in games 28 and 30 arrived, and 10 of 27 without it
