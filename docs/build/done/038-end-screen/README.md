# 038 End screen

**Built.** What still has to be tried is in [qa-1](../../active/qa-1/README.md), so tick it there.

After a match: who won, the score, and two buttons.

**At the end:** the match is over, the score is at the top with the big words, and there is one thing to press or one other.

Read first: `docs/game/match/README.md`, `src/game/ending/ending.ts`, `src/presentation/graphics/result.ts`.

## What is wrong now

The owner, 29 December: too many buttons and too much information at the bottom, and the score at the bottom left is too close to Rematch. At
1280 by 720 it touches it. In one row there are the score, a line to remember, Rematch, Arcade and Main menu.

## The new one

```text
┌──────────────────────────────────────────────────────────────────┐
│                       BLUE  5 - 7  RED                           │
│                    You scored from 11 metres!                    │
│                                                                  │
│                    (the players, celebrating)                    │
│                                                                  │
│                     [  BACK TO ARCADE  ]                         │
│  GREAT SCORING!                                                  │
│                        [   Rematch   ]                  Game 31  │
└──────────────────────────────────────────────────────────────────┘
```

- **Two buttons, one under the other.** Back to Arcade is the big yellow one and is chosen already. Rematch is smaller, under it.
- **The big words come first,** at the top. Then they become a sticker in the corner, and the score takes their place, big.
- **The score is at the top,** everything to press at the bottom, and there is space between the buttons and the feet of the players.
- **Main menu goes.** Arcade has Home.
- Back to Arcade goes to the match screen with everything as it was, for the same one or two people (086).

## Steps

- [x] The score and the line to remember go to the top, and the words to the corner. Under the words it was on top of her face
- [x] Two buttons, one under the other, for a match from Arcade
- [x] The same shape after a match of the Campaign, with its own buttons. The words go to the top left there, because the captain talks below
- [x] A match that did not come from Arcade has the same two. Home is on the Arcade screen
- [x] The browser tests that press Rematch or Main menu: `match`, `two-players`, `arcade`, `games-tool`
- [x] `docs/game/match/README.md` and `docs/game/style/`, which is new: how buttons look and how far apart they are

## Decisions

- The buttons still wait a moment before they listen, because she is still hammering a button from the match.
- The number of the game stays, small, in the corner: it is how to tell an agent about a match.

## Done when

- [x] Won, lost and drew, one person and two, with the longest words and a score of 27 to 14: nothing touches anything else, at 1024 by 768, 1280 by 720
      and 1920 by 1080
- [x] It works with only a gamepad, and with either of two: `two-players` presses Rematch with the second one
- To be tried, in qa-1: the owner likes it on the TV (owner)
