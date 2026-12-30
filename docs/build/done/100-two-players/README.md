# 100 Two players

**Finished 2026-12-30.** What only a person can say is in [qa-1](../../active/qa-1/README.md).

Two people on one screen, each with their own controls. The first time there is somebody to beat.

**At the end:** she and the owner play each other, one player each, on one keyboard, with a gamepad, or with
two gamepads.

**The first version is there** (29 December), and what to look at while playing is in [qa-1](../../active/qa-1/README.md). It keeps its number, because the code points to it with `100:`.
Whatever is built keeps two people in mind: nothing may assume that there is one person, or that they are blue.

Read first: `docs/game/engine/`, `docs/game/content/` (controls).

## What is ready, and what is not

Two people can play, each on a gamepad of their own, one on the keyboard, or both at one keyboard. Each has their own controls, and what they play on is remembered.
What is left needs two people: see [qa-1](../../active/qa-1/README.md).

## Where we are

29 December: everything under "First" is built and tested with pretended gamepads, and two people played three matches with a controller each that day (`../initial/PROGRESS.md`).
How it works is in `docs/game/match/arcade.md`, "Two people".

29 December, at night: seats, controls for each and two halves of a keyboard are built, and tested with pretended presses. Nobody has tried them on a real keyboard yet. The only
thing left under "Then" is an idea that nobody asked for.

Worth looking at while they play: is the tackle fair between two people, can both be told apart when they stand on each other, and is the Hype bar at the top
too small. In a match of two a side against each other, each has only a keeper beside them.

## First: enough to play this evening

The thinnest version that is fun. Nothing in it is thrown away later. They have a PS4 controller that works, so one plays on that and the other on
the keyboard, or both on controllers.

- [x] Arcade has a button "2 players", on the screen as it is now. With two, each presses a button on what they want to use
- [x] Each one's presses go only to their own player. On her own, everything stays as it is
- [x] **Against each other:** she is on her team, and the other person is the star of the other team
- [x] **Together:** both on her team, against the computer. A side of two is one player and a keeper, so it is always three a side or more
- [x] Two rings and names that differ in shape as well as colour, and the camera keeps both in view
- [x] Either can pause, and pulling out a controller pauses too
- [x] An ending that cheers the winner by name and is kind to the other, with a rematch
- [x] **Moves on the pause card:** all ten, each with when it happens and the button that person presses. Taken from 031, or both sit down to play
      and still nobody knows them
- [x] Tests for whose presses go where, and a browser test with two made-up controllers that plays to a rematch

Two halves of one keyboard, changing the controls for each person, and hints for both come after that evening. What they notice goes in
`../initial/PROGRESS.md`.

## Then: the whole of it

- [x] **Seats.** Player 1 and Player 2 each have a device, a preset and their own changes, remembered on that
      computer. The number of seats is a list, not two copies of everything
- [x] It is part of Arcade, with every move of 030 for both. The Campaign (065) is for one person
- Only an idea: **somebody who stops playing.** In game 30 the owner stopped to watch her, and their player stood still for 80 seconds. The computer could play for
      them until they press something. Nobody asked for it: an idea
- [x] **Joining:** each presses a button on what they want to use. A gamepad belongs to whoever pressed it. Unplugging one pauses the game and says whose it
      was. Better screens for it are in 086
- [x] **Controls screen for each player,** with a tab each. A key can only belong to one of them: taking
      one the other has swaps it, and says so
- [x] **Two halves of a keyboard:** new presets so hands do not cross. A first guess is WASD with F G H on the
      left, arrows with comma, full stop and slash on the right. Running faster is the space bar and M, changing player T and L, pausing Esc and Backspace
- [x] Show each key lighting up as it is pressed, because many keyboards miss keys when several are held.
      If theirs does, the answer is a different preset or a gamepad
- [x] Against each other, or together against the computer
- The tackle, tried by two people who really want the ball: in qa-1
- [x] Names and rings that differ in shape as well as colour
- [x] Key hints for both, one at each side of the screen, and a score for each team
- [x] Either of them can pause, and both can move round the menu, on one keyboard each with their own keys
- [x] `docs/game/content/`: how to add a preset for one or two. Seats are in `docs/game/match/arcade.md`

## Left out

Playing over the internet, more than two people, and a split screen: the whole pitch is always in view.

## Decisions

- On her own, everything stays as it is now: keyboard and gamepad both work, with nothing to choose.
- The simulation is not told which players are people. A seat only says whose commands go to which player.

## Done when

- In qa-1: both can run and shoot at once on one keyboard, on a keyboard and a gamepad, and on two gamepads. On two gamepads they did (games 28 to 30). On one keyboard a
      browser test does; a real keyboard is in qa-1
- [x] Each one's changed keys are still there after a reload, and never clash
- [x] Tests cover: seats, the clash, the tackle, and that no player can be tackled over and over
- They have played each other three times. Whether somebody asked for more is in qa-1 (owner)
