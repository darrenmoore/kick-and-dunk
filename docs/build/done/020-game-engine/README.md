# 020 Game engine

One player, one ball, the real arena. The first thing that is actually playable.

**At the end:** run about, dribble, shoot into the goal or throw into the hoop, and see the score go up.

Read first: `docs/game/character/` (animation), `docs/game/arena/`, `docs/game/content/`.

## Steps

- [x] The 60-steps-a-second simulation, running in Node with no screen
- [x] Input that turns keys and buttons into actions (pass, shoot, special), from the presets in
      `content/config/controls.json`
- [x] A controls screen: pick a preset, or press a key to change one; remembered on that computer
- [x] Gamepad support, using the standard layout a PS4 controller reports
- [x] Running, turning and stopping that feel quick
- [x] A list of balls, not one ball, so Multiball needs no rewrite. It starts with one in it
- [x] The ball: rolling, bouncing, rebounding off the walls and posts
- [x] Dribbling, kicking, picking up and throwing
- [x] Goals and hoops counted once each, then the ball back in play
- [x] Rules for the arena's boost pads and barriers
- [x] Sounds for what happens, and a mute button
- [x] A small on-page panel for tuning speed, kick power, bounce and aim help while playing, saved to
      `content/`
- [x] `docs/game/engine/`: the order things happen in one step, how the ball and scoring work, how to add
      an action, an arena element's rules or a controls preset, and how to test it all. Gotchas

## Left out

Tricks, other players, the clock, menus.

## Decisions

- Controls come from the picture: arrows move, Z passes or tackles, X shoots or dunks, C is the special.
  Three buttons are plenty for her. This replaces the longer list in the roadmap. It is the default
  preset; WASD with J K L is the second. Trying it on a real PS4 controller waits until one is plugged in.
- Speeds, bounce and the rest start from `content/config/game.json`, which already has first guesses.
- Points come from the match type: normally a goal is 1, a hoop 2, a long hoop 3.
- The ball starts with our own simple physics. Use Rapier only if that is not good enough.
- `src/simulation/types.ts` is the agreement between the simulation, the input and the drawing: commands go
  in, state and events come out. AI and tests play through the same commands.
- What the buttons do for now, with one player. 030 adds tricks and tackles on top:

  | | Z | X | C |
  |---|---|---|---|
  | Ball at her feet | Pass | Hold to charge, let go to shoot at the goal | Flick it up into her hands |
  | Ball in her hands | Throw it a short way | Throw it at the hoop | Put it down |
  | No ball | Jump | Jump, and catch the ball if it is in reach | Jump |

- Feet mean goal and hands mean hoop, so she never has to pick a target. The ball drops to her feet after a
  few seconds in her hands.
- The game starts from the front page with one big Play button. Sound needs a click first anyway, and 050
  turns that page into the title screen. `?play` starts at once, for tests and pictures.
- Practice has one team that scores in both ends, so whichever goal she runs at works.
- Above the crossbar is a wall, and the net has a roof, so a ball over the bar comes back into play.
- Boost pads and barriers get their rules here, in `src/simulation/elements/`.
- Sounds come from the simulation's events through `docs/game/audio/`.

## From 001

- The run clip suits about 4.6 metres a second for a middling player. Play it faster or slower to match the real speed, or feet
  will skate: `cfg('game.player.runSpeed')` is 6.
- Jump, dunk, dive and celebrate lift the body themselves (`animation.leap`). Once the simulation moves
  players up and down, set those to 0 or the height counts twice.
- The kick meets the ball at 0.36 of the clip and the dunk slams at 0.56. Move those into
  `animation.json` when the ball needs them.
- `dive` goes to the player's left. `mirrored()` makes the other side; the animator needs a way to ask.

## Done when

- [x] Tests cover: goal, hoop from above, no hoop from below, no double scoring, ball cannot leave
- [x] The same seed and inputs give the same result with and without a screen
- [ ] It is fun to kick the ball about alone for five minutes (owner)
