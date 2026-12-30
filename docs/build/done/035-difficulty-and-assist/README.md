# 035 Difficulty and assist

> **Built, and closed on 29 December.** What is not ticked here is a check, and is ticked in [qa-1](../../active/qa-1/README.md) instead.

Other teams that play differently from each other, and quiet help when she is losing.

**At the end:** each opponent has its own style, made of a few numbers from 0 to 1. The same trick does not win every time. After a
few lost matches she has a better chance, and does not notice why.

Read first: `docs/game/ai/`, `docs/game/engine/`. Needs 028, to see what people really do.

## Shots that always go in

The owner found one on 28 December: go to the bottom right and shoot straight up. Tried in Node against the computer's keeper alone:
from z = 3.6 and 3 to 5.5 m from the goal line, the best charge went in **every time, on easy, medium and hard**. There are others.

- [x] `scripts/shots.mjs`: from a grid of places, three ways of facing and three charges, how often it goes in. Started in `temp/spots/`
- [x] No place where one way of shooting goes in more than about 9 times in 10 on easy, 7 on medium, 5 on hard. Straight in front of an
      empty goal is of course fine
- [x] The keeper comes across to the near side in time, and guards the side somebody faces, not only where the ball is
- [x] **Keepers remember.** A shot like one that went in before is expected a little more each time, and forgotten slowly. How well they
      remember is one of the numbers below
- [x] Aim help is weaker from beside the goal than in front of it, and never the same to the centimetre

## Straight at the goal sometimes works

The other side of it, also from the owner: a plain shot from the front has to have a chance. How often depends on the numbers below.

- [x] **The keeper guesses, and sometimes wrongly:** leans or dives to the wrong side, goes too early, or lets it through their legs. It has to
      look like a real, funny mistake, with a face to match, and not like letting her win
- [x] A keeper cannot see through people: a shot from behind another player is noticed later
- [x] A shot charged just right, or right after going round somebody, is harder to save
- [x] First guess for a well-charged shot from the front with only the keeper there: 6 in 10 on easy, 4 on medium, 2 or 3 on hard

So every place has some chance and no place is certain.

## Full power is not a sure goal

The owner scores nearly every time by holding shoot until the bar is full. Measured in Node, 35 places, the best of the five sticks that point
that way, standing still, with only the keeper there (`temp/spots/stand.mts`):

| Held | Easy | Medium | Hard | Places that never miss on hard, of 35 |
|---|---|---|---|---|
| 0.05 s | 85% | 60% | 49% | 17 |
| 0.3 s | 74% | 73% | 55% | 17 |
| 0.6 s | 80% | 81% | 66% | 22 |
| 1 s, full | 81% | 82% | 72% | 23 |

His own game 4, on easy (`node scripts/game.mjs 4`), says the same. Charged 70% or more, 9 of 10 kicks went in. A tap, under 20%, 13 of 25.
Between those he kicked once. The one that failed, at 100%, was saved by the keeper, who stood in front of it.

Aimed at the middle of the goal it never goes in, at any power, because the keeper stands on exactly that line. So holding longer costs nothing, and
only the side matters.

- [x] **A best moment on the bar,** a bright stripe at about three quarters. Let go there: PERFECT!, a sharper sound, the ball burns, and it is the hardest
      to save. With a lot of assist the stripe is wider
- [x] **Held on past it,** the bar shakes and the shot is the fastest but wild: it may go over, hit the bar with a great clang, or be punched away.
      Often still a goal on easy
- [x] **A quick tap** is quiet and placed, good close in and when the keeper is on the wrong side
- [x] Charging takes time while others close in. The keeper sees a long charge coming and comes out to make the goal smaller
- [x] A shot nobody saves should still look great when it misses: the bar shakes, the crowd goes "oooh", and the ball stays in play, often high
      enough for a header (030)
- [x] The same table again, on every difficulty. Wanted for full power, best stick: about 65%, 50% and 35%. For the best moment 80%, 65% and 50%

Measured on 29 December with `scripts/shots.mjs`, 28 places, 16 tries of each, standing still, only the keeper there. The best stick, before and after:

| | A tap | A quarter | Best moment | Full | Held too long |
|---|---|---|---|---|---|
| Easy | 75 → 42% | 82 → 47% | 83 → 66% | 85 → 52% | 83 → 52% |
| Medium | 69 → 29% | 72 → 42% | 83 → 56% | 84 → 40% | 84 → 43% |
| Hard | 46 → 13% | 51 → 29% | 66 → 41% | 70 → 23% | 71 → 27% |

These include 5 places 2 m in front of the goal, where the keeper takes the ball before a long charge is done. On hard, a few ways from 3.5 m
in front still go in 6 or 7 times in 10.

## A team is a few numbers

Each from 0 to 1, two decimals at most, easy to save and to compare. `content/config/difficulty.json` says what 0 and 1 mean for each
in real settings, and everything between is worked out. Easy, medium and hard become named sets of them.

| Number | 0 | 1 |
|---|---|---|
| `reactions` | Notices late | Notices at once |
| `aim` | Often misses | Hits the corners |
| `keeper` | Often guesses the wrong way | Reads the shot, and is hardly ever fooled |
| `memory` | Falls for the same shot every time | Has seen that one before |
| `chasing` | Waits in their own half | Always after the ball |
| `passing` | Runs with it | Passes early |
| `hoops` | Goes for goals | Goes for hoops |
| `tricks` | Plain | Flicks, dodges, supers (030) |
| `running` | Hardly uses the run button | Uses it well |

The first four are how **hard** a team is, the rest are its **style**. A difficulty sets the first four and a country (065) the rest, so any country
can be played at any difficulty. Nobody ever runs faster than she can.

## Assist

One number from 0 to 1 for each person: how much help they get. It is part of the match, so a saved game plays out the same.

- **What it does,** all of it small: aim leans a little more, a loose ball is gathered from a little further, the run energy fills faster, her own
  keeper is sharper, and the others hesitate slightly longer and choose the easy pass less often.
- **It goes up** a step after each lost match against the same team (0.15), and during a match when she is well behind (up to 0.25 more).
- **It comes down** slowly when she is winning. When she wins easily, again and again, the other team gets a little sharper instead, so
  that it does not get dull.
- **Never obvious.** It changes only at a kick-off, one small step at a time. No message, no change of anybody's speed, no ball that bends
  in the air, no keeper who falls over. The other team still scores.
- Two people against each other: off, unless switched on for one of them in Settings.
- Kept for each opponent on that computer, behind the same small module as the campaign's progress.
- The owner sees it with `?debug` and in the story of a saved game, and it can be switched off there.

## Left for later

- Switching assist on for one of two people who play against each other, in Settings: with 100, there is no second person yet
- `tricks` means swerving and juggling until 030 brings moves
- A script that plays like the owner wins easy 10 to 4, and medium and hard about 8 to 4, five times in six. Tackles do it, not shots

## Steps

- [x] The numbers, the three difficulties made from them, and matches that come out as before
- [x] Shots that always go in, above
- [x] Styles that can be told apart: a script plays each and shows different numbers of passes, hoops, tackles and long shots
- [x] Assist after lost matches, then during a match
- [x] Sliders in the live tuning panel for the nine numbers of the match being played and for the main ones of assist. What 0 and 1 mean has none:
      that is `means` in `difficulty.json`
- [x] `docs/game/ai/`: the numbers, how to make a team, how assist works. Gotchas

## Done when

- [x] The clumsy script wins about 8 in 10 on easy, 5 on medium, 1 on hard, with assist off: 84, 48 and 14% of 80 quick matches each
- [x] Made to lose three times, it then wins clearly more often, and never every time: 70% instead of 51% on medium, and 88% after five
- [x] The owner's corner shot, tried again and again in one match, stops working
- [ ] She has not noticed the help. The owner has not either, without looking (owner)
