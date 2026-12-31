# Moves, combos and Hype

A move is what a button does in one particular moment: C with somebody in the way flicks the ball over their head. She never picks a
move from a list. The moment picks it, and the hint at the bottom left says it.

- [adding.md](adding.md): add a move, from its file to its clip, sound and test. Also a new rule, and a new moment.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

Try them at `/tools/moves/`. How a match calls a move is in [the engine](../engine/README.md#moves).

## The parts of a move

| Part | Where | What it decides |
|---|---|---|
| The file | `content/moves/<id>.json` | Name, hint, points, five numbers, clip, sounds, and the two words below |
| The moment (`moment` in the file) | `src/simulation/moves/moments.ts` | Which button, and when it can be done |
| The rule (`does` in the file) | a file in `src/simulation/moves/`, listed in `index.ts` | What happens to her and to the ball |
| How it looks, if the file is not enough | `effects.moves` in `content/config/effects.json` | More clips that take turns, trails, a stop at the hit, shaking |
| What is shouted | `words.moves` in `content/config/hud.json` | A few ways to say it. Without an entry, the words in its file |
| Who has it | `usual` in `content/config/tricks.json`, or `MatchSetup.moves` | See below |

So Slam Dunk and Mega Dunk are one rule with other numbers and another moment, and most new moves need no code.

**The five numbers.** `windUp` is the time until it happens, `recovery` the time after that. `reach` is how near something has to be, for the
moment as well as for the rule. `power` and `speed` mean whatever the rule says: how hard the ball goes, how high she jumps, how fast she
runs. **0 means that this move has no use for it**, and then the page shows no slider. Numbers that belong to a moment or to every move
are in `tricks.json`.

`contact` in the file is how far through the clip the ball is hit, so the clip fits any wind-up. `slow` is how fast the match runs until then.

## Which move a button gives

`moments` is a list in order. For each one: is the button still free, has her team a move for it, and does `fits()` say yes? The first
one wins. Supers come first in the list, so with a full bar C is the super, with somebody in the way a flick, and otherwise what it was
before there were moves.

The hint and the button both ask `offers()` in `play.ts`. The answer for each player is in the state as `player.can`, so drawing, hints
and the computer's players read it and never work it out again.

**Who has which moves.** `MatchSetup.moves` is a list of ids for each team. If two of them have the same moment, **the first in the list
is used**: that is how another move takes a place, and how the campaign can give her one at a time. A moment without a move is passed over.
Arcade and practice use `tricks.usual`, or `moves=dodge,header` in the address.

## Moves from two presses

The first press always does its own job at once, and the second adds to it. Nothing waits to see whether a second one comes, and none of them is ever needed.

| Move | What it does | What it hangs on |
|---|---|---|
| **Slam It Back**, Shoot after her own throw | `slam_in.ts`: she flies up to the ball and slams it in | `overRing()` in `places.ts` looks ahead. The hint is there only when the throw is going to miss and she can be there in time |
| **Give and Go**, Pass after a pass | `give_and_go.ts`: writes `state.asks[friend]`, and the friend sends it back at once, ahead of where she runs | `runner.gave`, for `tricks.giveAndGo.seconds`. It counts when she has the ball again. With two a side the friend is the keeper. A person as friend is only asked |
| **Fake Shot**, Run while the bar fills | `fake.ts`: swings, keeps the ball and bursts away. Keepers who panic dive for it | `runner.ignoresShoot`: Shoot is still down, and starts no other shot until it is let go |
| **Alley-oop**, Pass from the hands with a friend at the hoop | `lob.ts`: throws it up over the ring, where the friend does Alley Dunk | `joins()` starts the friend's part, and when that works it counts for her. Needs three a side. A computer friend goes to the ring when she comes near it (`ai.play.space.ring`) |

The end of `dunk.ts` and `slam_in.ts` is the same and is in `ring.ts`.

In the Campaign no country teaches them. She has them there once she has a star for them in Practice, like any other move.

## Combo and Hype

One record for each team that has moves, `state.hype[team]`. It goes up in `countMove()` in `hype.ts`, and all at once by a [surprise](../surprises/README.md).

- **What counts** is up to the rule: it calls `worked()` when the move came off. A flick counts when she has the ball again behind them. With
  `countsWhen: "scored"` it counts only when it goes in. That is for Jump Shot, or every plain throw would fill the bar.
- **Combo:** another move than the last one makes it one longer. The same one again leaves it as long as it is.
- **What it is worth:** its `points` times the length of the combo, up to `combo.mostTimes`. The same one again is worth `sameAgain` of its points, then half
  of that each time, and after `sameMost` of them nothing. Another move or a shot makes it worth everything again. Waiting does not: 18 wall runs in a safe
  corner once filled a whole bar.
- **It ends** after `combo.seconds` without another. That clock stands still while the ball is out of play. The bar never goes down by itself.
- **Hype** is for a team that has a super: without one there is no bar, and it never gets full. It is full at `combo.fullAt` points and then gives one super. The super empties it when it starts, and is not a trick itself.

The match says so with the events `trick` and `hype-full`.

## The page

`/tools/moves/` puts her where the moment fits and presses the button, through the same `match.step()` as a game. A slider changes the move
at once and does it again. The purple part of the line under the picture is the wind-up, the blue part what comes after.

| | |
|---|---|
| **My turn** | She presses. Time nearly stops while the button would do it, until she has one star, and a little less until she has two. Addresses with `turn` open like this |
| **How often does it work?** | Does it 40 times from places round the spot, without a picture, against the keeper and the defender chosen above. The quickest way to see that a number broke something, or made it too sure |
| **A friend** | A second person steers the defender: with the controller, or if there is none on the right half of the keyboard while she has the left, with the keys of the game |
| `?move=dodge&seed=1` | Opens with that move, and the same luck each time |

| File in `tools/moves/` | What |
|---|---|
| `lesson.ts` | My turn |
| `two_people.ts` | Splitting the keys between two |

One go at a move (`attempt.ts`), the picture of it (`stage.ts`) and counting the stars (`turns.ts`) are the game's own, in `src/game/training/`:
see [../training/](../training/README.md).

## What must stay true

- **The hint never lies.** Whatever could make a move impossible is asked in `fits()`. A rule never refuses.
- **Nobody is ever stuck.** `begin()` ends a move, so a stumble, a kick-off or a party does too, and nothing lasts longer than `longestSeconds`.
- **A wrong press never costs her the ball.** A move that loses it when it fails is not for this game.
- **No code asks for a move by its id.** What is different goes in its file or in `effects.moves`.
- **Only supers are as good as sure.** Anything else a keeper has to be able to stop. The page says how often it goes in.
- **A match without `moves` is exactly what it was before there were any.** A test holds on to that.
