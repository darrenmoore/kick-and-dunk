# 025 Library

One page where the owner looks at the things that move and shine before they go in the game.

**At the end:** open `/tools/library/`, pick a tab, press something and watch it, close up or as in a match.
Anything added to the game's lists later shows up there by itself.

**Where we are:** built, and waiting for the owner to say it looks right. The graphics are not in the game yet, and
the big words are too heavy. [PROGRESS.md](PROGRESS.md) has what works, what does not, and what to watch for.

Read first: `docs/game/library/`, `docs/game/tools/`.

## Steps

- [x] The page, with an Animations tab: every clip, on any saved player
- [x] Effects: the folder, how one is played, and the first two (goal confetti, kick burst)
- [x] Graphics: the folder, and the first four: big words such as MEGA DUNK!, the Hype bar, the scoreboard with
      clock and team badges, the combo pop-ups. Also all of them together
- [x] Play again, Loop, Slow, Game view
- [x] A browser test that opens every item on every tab
- [x] `docs/game/library/`: how to add an effect or a graphic, how to look at one, what it may cost. Gotchas

## Left out

Sliders and Save, sounds (`/tools/audio/`), arena pieces (`/tools/arena/`), and playing any of it in a
match. 020 plays the effects, 050 puts the graphics on the screen, 060 makes the rest of the effects.

## Decisions

- It takes the place of the `/tools/effects/` page that 060 had planned, and of its `docs/game/effects/`.
- 030 keeps its own page. That is for tuning a whole move with a ball and defenders; this one shows looks.
- Effects are 3D and live in `src/presentation/effects/`. Graphics are flat, made of HTML, and live in
  `src/presentation/graphics/`. One file each, found by themselves, like the arena pieces.
- An effect is worked out from its age alone, so it can be slowed down or stopped at any moment.
- The lettering is Exo 2, kept in `assets/fonts/`, because no font on a computer looks like the pictures.
- The owner wants it loud: glow, lightning, sparks, letters that land. `mega-dunk.png` is the measure.

## Done when

- [x] Every item opens and plays with no errors close up (`library-tool.spec.ts`)
- [ ] Every item has been looked at in Game view. The graphics, confetti and kick burst have
- [ ] The effects and graphics look right (owner)
