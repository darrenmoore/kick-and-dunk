# 030 Moves tool

> **Built, and closed on 29 December.** What is not ticked here is a check, and is ticked in [qa-1](../../active/qa-1/README.md) instead.

A practice pitch for the tricks: one player, the ball and a few defenders.

**At the end:** open `/tools/moves/`, do any move with one press, slow it down, adjust it and save it.

It comes after 020 because a move is mostly what it does to the ball, and that needs the real ball,
running and controls. Read first: `docs/game/engine/`, `docs/game/character/`, `docs/game/tools/`.

## How moves work

**Three buttons, and one to run.** Each moment in play has one move, and the button does whatever suits that moment. She never has to
remember a list, and the hints at the bottom left always say what each button does now.

| The moment | Button | Move |
|---|---|---|
| You just passed, and the ball is still loose | Run | **Wall Run** |
| Somebody in your way, ball at your feet | C | Rainbow Flick over their head |
| Nobody in your way, ball at your feet | C | Flick it up into your hands, as now |
| Ball in the air at head height or above | X | **Header**, at their hoop or goal |
| Ball in the air below that, near their goal | X | Bicycle Kick |
| Ball in your hands, close to the hoop | X | Slam Dunk |
| Ball in your hands, further away | X | Jump Shot |
| They have the ball | Pass | Tackle, as now |
| Hype is full | C | The super: Rocket Kick at the goal, Mega Dunk near the hoop |

**Combo:** different moves in a row count up, and doing the same one again does not. **Hype** fills up with the combo. A full bar
gives one super.

**A move is one file and one small rule.** `content/moves/<id>.json` has its name, the moment, the button, its clip, sound and
effect, and its numbers: wind-up, power, reach, speed, recovery. `src/simulation/moves/<id>.ts` has what it does to her and the
ball. Adding a move means adding those two, and the buttons, hints and tool find it by themselves. 130 puts new moves in the
place of these ones, so which move belongs to a moment has to be a choice, not written into the code.

**A match is told which moves each side has.** In Arcade, alone or with two people, that is all of them. In the Campaign (065) she
starts with the basics and learns the rest. A moment whose move she has not got falls back to what the button did before 030.

## The run button

Asked for by the owner on 28 December: the top right of the gamepad is where games put it. This is newer than any plan in
`temp/plans/`, and wins over it.

- A new action, `run`, in `controls.json`: R1 and R2 on a gamepad, Space in both keyboard presets. Not Shift: pressing it five
  times brings up a Windows question about Sticky Keys. It can be changed in Controls like the others.
- Hold it to go faster, up to `game.player.sprintSpeed`, with a trail. It lasts a couple of seconds and then fills up again, or
  she would simply never let go. A ring or small bar by her feet shows how much is left. Running out only means normal speed.
- With the ball the gain is smaller, so that she can still be caught. `chaseBoost` stays.
- After her own pass, it is Wall Run (below).
- Computer players use it too: hardly on easy, well on hard. Check the balance again.

## Pass never throws the ball away

Also from the owner: she will press pass by mistake when there is nobody to pass to. Today the ball then simply rolls off.

- Somebody of hers that way: pass to them, as now.
- Nobody that way, but a wall close in front that will send it back: a wall pass, on purpose.
- Neither: she keeps the ball. A small touch in front of her and a soft sound, so that the button still answers. Never a pass
  back to her own keeper that she did not aim.
- The hint for pass shows only when there is somebody, or a wall, to pass to.
- How near the wall has to be goes in the settings. Pressing pass again and again must never lose the ball either.

## Headers

The owner finds it great fun when the ball is in the air and a head knocks it into the other team's basket. It happens by luck now. Make it
a move, and make sure there are chances for it.

- Press shoot with the ball coming down near her: she jumps to meet it by herself and heads it. High and near their hoop it goes for
  the basket, otherwise at the goal. The timing is generous, and the nearer to right it is, the better it goes.
- Just running or jumping into a high ball still knocks it on, as now, and may still go in by luck.
- It scores as much as a throw from there, with HEADER! and a sound of its own, and counts for the combo.
- **Chances:** the ball has to be up there often enough. High bounces off the wall and backboard, a keeper who knocks a shot up,
  a teammate or her own keeper lobbing it to the hoop, and her own flick up. Count in fast matches how often a header is
  possible: at least three times a match.
- Computer players head it too, now and then, and more on hard.

## Wall Run, the first one

The owner found it by playing: pass against the wall, run past somebody, and get it back. They could not catch up with the ball.

- Pass, then press run within about a second while the ball is loose. She rushes to **where the ball will be**, not where
  it is, with the bounce off the wall worked out. A ring on the ground shows the place.
- She goes at about `game.player.sprintSpeed` (nothing reads it yet) with a trail behind her, steers herself, and takes the ball
  in her stride. Pushing the stick another way lets go of it.
- Only for a ball she passed herself, once for each pass, and it ends when somebody else gets the ball. So it is never a way
  to run fast all the time.
- It works without the wall as well, but off the wall it counts for the combo and says WALL PASS!
- It is on the run button and not a second press of pass, so that pressing pass too often never sets it off.
- The bots do not answer it on easy. On hard they may use it themselves.

## The page

The practice pitch, a button per move, slow motion and step buttons, and sliders for the chosen move:
wind-up, power, reach, recovery. Save writes `content/moves/`.

## Steps

- [x] Pass never throws the ball away
- [x] The run button, on the gamepad, both keyboard presets, the hints, How to Play and the Controls screen
- [x] The parts of a move, and which one a moment gives, with Wall Run as the first to go all the way through
- [x] Sliding tackle and dodge. The simple tackle comes from 029
- [x] Headers, and enough high balls to use them on
- [x] Rainbow flick, bicycle kick, jump shot, slam dunk
- [x] Combo: different moves in a row count up; repeating one does not
- [x] Combo and Hype belong to each team, so two people playing each other both have their own
- [x] Hype: fills with combos, then C does the super: Rocket Kick at the goal, Mega Dunk near the hoop
      (`../initial/rocket-kick.png`, `mega-dunk.png`)
- [x] Defenders that stand still, walk, or try to tackle, or a second person
- [x] Every move gets the sound and effect already waiting for it (`docs/game/audio/`, `docs/game/library/`),
      and the supers get their charge, trail, slam and big words
- [x] `docs/game/moves/`: the parts of a move, how to add one from file to animation to test, how combos
      and Hype count. Gotchas

## Decisions

- `play.png` shows more buttons (Space to flick, E for the super). Start with the three in the other
  pictures; a separate flick button is one more action in `controls.json` if she wants it.
- Run is the only extra button. No trick button: C does the trick that suits the moment, and becomes the super when Hype is
  full. Try it with her before adding buttons.

## Done when

- [ ] Every move works from the page and in play, and none leaves the player stuck
- [x] Tests cover the combo and Hype rules
- [ ] She can do a flick and a dunk without being taught (owner)
