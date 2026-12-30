# 031 Practice pitch

> **Built, and closed on 29 December.** What is not ticked here is a check, and is ticked in [qa-1](../../active/qa-1/README.md) instead.

A coach who shows her each move and lets her try it until she can do it.

**At the end:** she presses Practice, a new character says hello, shows a move, and she does it herself. Afterwards she knows which button it was
and when to press it.

The owner, 29 December: "we have no idea how to do the moves!" The ten moves of 030 are there, but nothing in the game teaches them.

Read first: `docs/game/moves/`, `docs/game/character/`, `docs/game/match/` (menus), and `src/simulation/moves/moments.ts` for when each move can
be done.

## Why nobody finds the moves

- **Practice has nobody else in it,** so Rainbow Flick, Dodge and Sliding Tackle can never come up.
- **The hint is small, at the bottom left, and gone in a moment.** It says the button but never what makes the move possible.
- **How to Play says "Press what turns yellow"** and names no move.
- **The page that does teach them is a tool,** `/tools/moves/?turn`, with sliders and Save beside it. Since 29 December the title has no links to
  the tools, so nothing in the game leads there.

## What we have already

Most of the hard part exists. Use it, do not write it again.

| Have | Where |
|---|---|
| Putting her, the ball and a defender where a move fits | `arrange()` in `src/simulation/moves/scenes.ts`. Made for this as well |
| One go at a move: done for her by a script, or waiting for her press | `tools/moves/attempt.ts` |
| Time nearly stops until she presses, then less each time. Three stars. Missing costs nothing | `tools/moves/lesson.ts` |
| The pitch with the game's own camera, sounds, hints and Hype bar | `tools/moves/stage.ts` |
| A speech bubble with a name and a badge | `src/game/campaign/bubble.ts` |
| The picture of her own key or gamepad button | `capFor()` in `src/game/input/key_caps.ts` |

The first three files in `tools/moves/` move to `src/game/training/`, and the tool imports them from there. A tool may use the game's code, never
the other way round.

## The coach

- A character of their own, `content/characters/<id>.json`, made at `/tools/character/`. A grown-up: taller than the players, with a cap and
  a whistle round the neck. The whistle is a new extra.
- **Name and looks are for her to choose.** Until she has: Coach Pip, so that nothing waits.
- **A new role, `coach`,** next to `player` and `keeper`, with a kit of its own in `teams.json`. Not a new team: every team in that file can be
  played against in Arcade. And not a `player`, or the coach would be picked for matches. Look for everything that reads
  `savedCharacters()` by team only: the bench in `ending/scene.ts` and `tools/arena/squad.ts` do.
- Always kind and short: one sentence at a time, eight words or so. Words on the screen. The family can record them later at `/tools/audio/`.
- Claps, cheers and dances with the clips that are there.

## How a lesson goes

1. **Watch.** The coach does the move, slowly, with the button shown big at the moment it is pressed.
2. **When.** One sentence: "Somebody in your way? Flick it over them!"
3. **Your turn.** She is put where the move fits. The coach stands beside the pitch, and the button is big in the middle, not only in the hint.
   Time nearly stops until she presses. A star for each time, three in all.
4. **In real life.** The third star is at full speed, with a defender who walks about, so she has to see the moment herself.
5. **Well done!** Next lesson is chosen already. The same button carries on.

Nothing is locked, nothing can be failed, and Back is always there. After a few misses the coach shows it again without being asked.

## The lessons

| Group | Lessons |
|---|---|
| First steps | Run faster · Pass · Shoot, and let go in the green · Flick up and throw at the hoop · Tackle |
| Tricks | Rainbow Flick · Dodge · Wall Run · Header · Slam Dunk · Jump Shot · Bicycle Kick · Sliding Tackle |
| Super | Fill the Hype with different tricks · Rocket Kick · Mega Dunk |

What the coach says about when, checked against `moments.ts` on 29 December. The buttons are the usual keys; always show hers.

| Move | Button | When |
|---|---|---|
| Rainbow Flick | C | Ball at your feet, somebody in your way, room behind them |
| Dodge | C | Ball in your hands, somebody in your way. Or at your feet with no room behind them |
| Wall Run | Space | You passed against the wall. Run and get it back! |
| Header | X | A high ball comes down near you, not too far from the goal |
| Slam Dunk | X | Ball in your hands, close to the hoop |
| Jump Shot | X | Ball in your hands, further away |
| Bicycle Kick | X | A ball at tummy height, near the goal |
| Sliding Tackle | Z | They have the ball and you are running after them |
| Rocket Kick | C | Hype full, ball at your feet |
| Mega Dunk | C | Hype full, close to the hoop |

**A lesson is an entry, not code:** `content/config/training.json` has the groups, the order, and for each lesson the move and the coach's
sentences. A lesson for a move needs nothing else, because its scene, button and clip are known. First steps have no move, so each of those has a small rule for
what counts as done, in a list beside the lessons.

## The Practice screen

- Practice on the title opens it. The coach stands on one side, the lessons as big cards on the other: name, button, stars.
- **The next lesson without stars is chosen already,** so that pressing the same button all the time goes through all of them.
- **Free play** is one of the cards: the pitch as Practice is now, and with a defender and a keeper to switch on, so every move can come up.
- Stars are kept on that computer, in one small module like `campaign/progress.ts`, so that 085 can keep them for each person.

## Reminders in a match

- **Moves on the pause card:** all ten, each with its button and its "when". The same sentences, from `training.json`.
- **The coach sends her there:** once, when somebody opens Arcade or Campaign and has never had a lesson: "Want to learn the tricks first?" Two
  buttons, and never asked again.

## Where we are

29 December: built. **Nobody has had a lesson yet**, so the step "try it with her before making the rest" was skipped: the owner was out and asked for as
much as possible. How it works is in `docs/game/training/`. What is left is watching her use it.

Different from the plan above:

- **"Fill the Hype with different tricks" is not a lesson,** only what the coach says before Rocket Kick. The two supers start with a full bar.
- **Free play is two cards** and not one with switches: "On my own" as Practice was, and "With others", with a player and a keeper of another team.
- **The hints and the score are hidden in a lesson,** because the big line at the bottom says the same.
- The coach is Coach Pip, until she chooses a name and looks at `/tools/character/`. To make it another one, change `coach` in `training.json`.

## Steps

- [x] `attempt.ts`, `lesson.ts` and what both need of `stage.ts` to `src/game/training/`. The tool works as before
- [x] One lesson from start to finish, Rainbow Flick, with any character as the coach. **Try it with her before making the rest**
- [x] The coach: role, kit, whistle, file. Nobody but Practice ever puts them on a pitch
- [x] `training.json` and all tricks. The file is there since 100, with the group and the "when" of each move
- [x] First steps
- [x] Hype and the two supers
- [x] The screen with the cards, and the stars kept
- [x] Free play with a defender and a keeper
- [x] Moves on the pause card (made with 100: `src/game/hud/moves_card.ts`)
- [x] The question before the first match
- [x] How to Play: "Yellow? Trick!" points to Practice
- [x] `docs/game/training/`: how a lesson works, how to add one. `docs/game/moves/adding.md`: a new move needs a lesson

## Left out

- Learning moves in the Campaign. 065 does that with the captains, and uses the lesson made here.
- Lessons for two people at once.

## Done when

- [x] A test fails when a move in `tricks.usual` has no lesson
- [x] A test does every lesson with only the button that the coach names, and gets its three stars
- [x] The coach is never in a match, on the bench, in Arcade's lists or in the arena tool's teams
- [x] It works from the title to three stars with only the keys, and with only a gamepad
- [ ] It can be read on the TV from the sofa (owner)
- [ ] She does a flick and a dunk in a real match after her lessons, without being told (owner). The same is asked in 030
