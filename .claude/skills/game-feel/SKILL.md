---
name: game-feel
description: How Kick & Dunk should play and feel, covering controls, moves, camera, effects, sound, difficulty and live tuning. Use when building or adjusting any move, control, animation timing, effect, sound, HUD element or AI difficulty.
---

# Game feel

The player is eight. She should know where the ball is, who she controls and which way to go without
being told. Adults can find the depth later.

How the parts work and how to add to them is in `docs/game/`. This page is about what feels right.

## Rules

1. **Something happens on the very next step.** Every press gets a visible or audible answer at once,
   even when the move has a wind-up.
2. **Never freeze the player.** No long lockouts and no "press to continue" in the middle of play. A
   press made slightly early is remembered and used, not dropped.
3. **Help quietly.** Aim, pass and catch assists lean towards what she meant. Tune them until the basic
   pass and shot simply work.
4. **Failing is funny, not punishing.** A missed trick is a short stumble, then straight back in.
5. **The ball always wins.** No effect, player or HUD element hides it. If something might, fade it.
6. **Wins are big, restarts are quick.** Celebrate every goal, let it be skipped, and get the ball back
   in play fast.
7. **Easy means kinder, not slower.** Difficulty changes the AI's reaction time, choices and mistakes.
   Nobody gets impossible speed, and the AI presses the same inputs a player does.
8. **A wrong press never costs her the ball.** She will press things by mistake, and often. A button with nothing
   useful to do gives a small harmless answer, and its hint is not shown.

## Making a move feel good

Wind-up, contact, follow-through. At the moment of contact stack a few small cues: a very short pause,
squash and stretch, a burst of particles, a sound, a slight camera nudge. Raise the pitch as a combo
grows. Then take cues away until it is clear again.

- Show tension with something still, like a glowing edge or a filling meter. A pulsing or zooming screen
  gives people headaches.
- Movement speeds up and slows down; it never teleports.
- Gate animation on what the player means to do. A standing character has a calm idle, not a loop
  of every frame.
- Respect reduced motion, and keep camera shake adjustable.

## Sound

- A sound marks something the player cares about, once per event, never per frame.
- One action, one main sound. Vary the pitch a little on anything heard often.
- Ask whether it is still pleasant the fiftieth time.
- Start audio only after a click or key press. No sudden loud sounds.

## Tune live, together

Guess, edit, reload, look is far too slow. Every feel number gets a live control in its dev tool, so
the owner can drag it while playing and save it to `content/`.

- Draw the real hitbox, goal line or hoop sensor using the same functions the simulation uses, so the
  picture cannot disagree with the game.
- Show the current state as text: possession, move phase, speed, combo.
- Save to the file or keep a draft. Values that live only in the page are lost on reload.

A number that has been tuned by playing beats the number in the roadmap.
