# 100 Two players

Two people on one screen, each with their own controls. The first time there is somebody to beat.

**At the end:** she and the owner play each other, one player each, on one keyboard, with a gamepad, or with
two gamepads.

**This is next** (the owner, 29 December): they want to play with their daughter. It keeps its number, because the code points to it with `100:`.
Whatever is built keeps two people in mind: nothing may assume that there is one person, or that they are blue.

Read first: `docs/game/engine/`, `docs/game/content/` (controls).

## What is ready, and what is not

The simulation already takes a command for each player and lets any number of teams and players in. What has
one person built in is `createInput()` (one command, one set of keys, any gamepad), the Controls screen, the
key hints, and `play.ts`.

Looked at again on 29 December: a match, the computer players, the quiet help and a saved game already take a list of people. The camera takes one too,
and is given only one. `planGame()` makes a list of one. `readGamepads()` mixes all gamepads into one, and the keyboard is mixed in with them.

## First: enough to play this evening

The thinnest version that is fun. Nothing in it is thrown away later. They have a PS4 controller that works, so one plays on that and the other on
the keyboard, or both on controllers.

- [ ] Arcade asks "One player" or "Two players", on the screen as it is now. With two, each presses a button on what they want to use
- [ ] Each one's presses go only to their own player. On her own, everything stays as it is
- [ ] **Against each other:** she is on her team, and the other person is the star of the other team
- [ ] **Together:** both on her team, against the computer. A side of two is one player and a keeper, so this needs three a side or more, and Arcade
      offers only those
- [ ] Two rings and names that differ in shape as well as colour, and the camera keeps both in view
- [ ] Either can pause, and pulling out a controller pauses too
- [ ] An ending that cheers the winner by name and is kind to the other, with a rematch
- [ ] **Moves on the pause card:** all ten, each with when it happens and the button that person presses. Taken from 031, or both sit down to play
      and still nobody knows them
- [ ] Tests for whose presses go where, and a browser test with two made-up controllers that plays to a rematch

Two halves of one keyboard, changing the controls for each person, and hints for both come after that evening. What they notice goes in
`../initial/PROGRESS.md`.

## Then: the whole of it

- [ ] **Seats.** Player 1 and Player 2 each have a device, a preset and their own changes, remembered on that
      computer. The number of seats is a list, not two copies of everything
- [ ] It is part of Arcade (050), with every move of 030 for both. The Campaign (065) is for one person
- [ ] **Joining.** "One player" or "Two players", then each presses a button on what they want to use. A
      gamepad belongs to whoever pressed it. Unplugging one pauses the game and says whose it was
- [ ] **Controls screen for each player,** with a tab each. A key can only belong to one of them: taking
      one the other has swaps it, and says so
- [ ] **Two halves of a keyboard:** new presets so hands do not cross. A first guess is WASD with F G H on the
      left, arrows with comma, full stop and slash on the right
- [ ] Show each key lighting up as it is pressed, because many keyboards miss keys when several are held.
      If theirs does, the answer is a different preset or a gamepad
- [ ] Against each other, one goal end each, or together, scoring in both
- [ ] The tackle from 029, tried by two people who really want the ball
- [ ] P1 and P2 markers and rings that differ in shape as well as colour
- [ ] Key hints for both, one at each side of the screen, and a score for each team
- [ ] Either of them can pause. The one who paused moves round the menu
- [ ] `docs/game/engine/` and `content/`: seats, and how to add a preset for one or two

## Left out

Playing over the internet, more than two people, and a split screen: the whole pitch is always in view.

## Decisions

- On her own, everything stays as it is now: keyboard and gamepad both work, with nothing to choose.
- The simulation is not told which players are people. A seat only says whose commands go to which player.

## Done when

- [ ] Both can run and shoot at once on one keyboard, on a keyboard and a gamepad, and on two gamepads
- [ ] Each one's changed keys are still there after a reload, and never clash
- [ ] Tests cover: seats, the clash, the tackle, and that no player can be tackled over and over
- [ ] They have played each other, and somebody asked for a rematch (owner)
