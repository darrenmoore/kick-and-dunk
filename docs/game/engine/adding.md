# Adding to the engine

Finish each of these with `npm run typecheck` and `npm test`, then play it. [../tests/](../tests/README.md) says how.

## What a button does

Everything a press can do is in `press()` in `src/simulation/match.ts`, by where the ball is: in her hands, at her
feet, or not with her. Where `goal` is set, it is a keeper by their own goal, and the same button does something else.

1. Add or change the branch there. It has to answer on the same step, with an event.
2. If it lets go of the ball, use `send()`; if it takes it, `take()`. They keep the rest of what is remembered
   about the ball right.
3. Return `false` if the button is for nothing just now, as for somebody who stumbles. The press is then kept and tried
   again for a moment.
4. Change the words for it in `ALWAYS` in `src/game/hud/hints.ts`. The test below presses every button and checks the words.
   For what a pass can be, change `planPass()` and `PASSES`, never one without the other.
5. Test it in `tests/simulation/buttons.test.ts`.

## Another button

Think twice: four are plenty for her, and a button can do something else when the moment is different.

These steps are for a button that is pressed. One that is held, like `run`, needs steps 1, 2, 4 and 5, and then its own function
that reads the command, as `sprint()` in `player.ts` does. Leave it out of `BUTTONS` there.

1. `content/config/controls.json`: a label in `actions`, and a free key or button in **every** preset. The
   Change buttons in Settings shows it by itself. Not `KeyV` in `arrows`: `tests/unit/input.test.ts` counts on nobody having it.
2. `src/simulation/types.ts`: a field in `Command`.
3. `src/simulation/player.ts`: `Button` and `BUTTONS`. Nothing complains if it is missing from `BUTTONS`; the
   button just does nothing.
4. `src/core/input.ts`: its `BUTTONS`, and the command made in `next()`.
5. Run the typecheck. It names every other place that writes out a whole command, tests included.
6. Say what it does at the top of `press()`, before the other branches. They end in "or else shoot, throw or jump",
   so a button that is not mentioned does those.
7. Its words in `ALWAYS`, a place for it in `hints_panel.ts`, and a test, as above. How to play (`src/game/training/how_to_play.ts`) names some buttons too.
8. Look at Settings, Controls, Change buttons at 1280x720. There are eleven, in rows of four, and Put it back is the twelfth: one more needs a fourth
   row, and `.keys` in `src/game/menus/settings/settings.css` has no room for it yet.

Something outside the match, such as pause, needs only step 1. The game then asks `input.pressed('…')`.

## A controls preset

Only a new entry in `controls.json`: [../content/adding.md](../content/adding.md#a-controls-preset).

## An arena element's rules

The picture of it comes first or at the same time: [../arena/pieces.md](../arena/pieces.md#an-element). A test
fails when one has no partner.

1. Copy `barrier.ts` (stops things) or `boost-pad.ts` (pushes them) in `src/simulation/elements/`. `size` is
   before it is turned or resized, and a push goes along its own +X, which has to be the way the picture points.
2. Add it to the list in `index.ts` there, under the file name of its picture.
3. Put its strength in `game.elements`. It is one number for every copy: rules get an element's place and size, but
   not its settings from the arena file.
4. If it does something no element does yet, give `ElementRules` in `rules.ts` a new optional field. Then use that
   field, never the element's name: in `world.ts` for what it is, in `boost.ts` for what it does once to whoever gets
   onto it. If it lifts her, also `begin(runner, 'jump')`, or she runs on in the air.
5. Test it with `withPiece()` in `tests/simulation/elements.test.ts`, turned as well as straight.
6. Tick it in the arena tool and press "Show walls": the orange shape has to fit the picture.

## An event, with its sound

1. `src/simulation/types.ts`: add it to `MatchEvent`, with whatever a sound or picture needs to know: where,
   how strong from 0 to 1, whose.
2. `events.push({ … })` in `match.ts` where it happens, or in `referee.ts` if it is about time. Once when it happens, not
   on every step that it lasts. Copy a position (`{ ...position }`), because the state moves on.
3. `src/game/match_sounds.ts`: a `case` for it. Nothing complains if you forget; it is just silent. More on that in
   [../match/adding.md](../match/adding.md#a-sound-for-something-that-happens).
4. Something to see goes in `onEvent()` in `src/presentation/match/show.ts`: [../library/README.md](../library/README.md#in-a-match).
5. Test that it comes once, with `only()` from `tests/simulation/practice.ts`.

## Something new for the ball to hit

If it stands on the pitch and an arena may have several, make it an element. Otherwise:

1. `src/simulation/arena_shape.ts`: its shape, worked out from the arena.
2. `createWorld()` in `src/simulation/world.ts`: a `Solid`. `near()` gives the nearest point of its middle and
   `thick` how far out it is bumped into. `upright()`, `rod()` and `ring()` make the usual ones.
3. Put it in `forBalls`, before anything it sticks out from, and in `forPlayers` if it stops her too.
4. If it should bounce or sound like nothing else, give it a new `part`. The typecheck then asks for its bounce in
   `bump()` in `ball.ts` and for its event. If hitting it can be a near miss, add it in `scoring.ts`.
5. Draw it from the same shape, in the picture and in `src/presentation/arena/overlay.ts`.
6. Add it to "says what it hit" in `tests/simulation/ball.test.ts`.

## A tuning slider

1. The number has to be in `game.json`, or in `camera.json` for the camera, and read with `cfg()` where it is used.
2. Add it to `tuning` in the same file: `setting` is the path inside that file, then a label the owner understands and
   a range. A path that is wrong stops the game from starting; `npx vitest run tuning` finds it first.
3. Open `?play&debug`, drag it, and feel the difference without a reload.

## A player action with its clip

1. Make the clip: [../character/animation.md](../character/animation.md#add-a-clip).
2. `src/simulation/types.ts`: its name in `Action`. `content/config/game.json`: how long it lasts, in
   `player.actionSeconds`. This is the length that counts in the match, whatever the clip's is.
3. `begin(runner, '…')` where it starts, in `match.ts`. To turn her during it, set `lookAt` after that, because
   `begin()` clears it.
4. `animate()` in `src/presentation/match/player.ts`: play the clip when it has just `started`. If the action is not
   mentioned there, no clip plays. When the ball leaves in it, start the clip at its `animation.contact`.
5. She can run during it, and then the run takes over almost at once (`seen` in the same place). A move with the whole
   body, such as the tackle, belongs in `whole` there: it is seen to its end.
6. If it has a face of its own, add it to `FACES` in the same file.
