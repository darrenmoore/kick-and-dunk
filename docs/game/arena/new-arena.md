# Making a new arena

## Decide what it needs

| You want | Where |
|---|---|
| Another size, goal, hoop, camera, light, colour, grip or bounce | Only the arena file |
| Another time of day | Only the file: `light`, and the `sky` piece, whose sun can be a moon |
| Other things around it, such as a jungle, space or the sea bed | New scenery: [pieces.md](pieces.md) |
| Another ground, such as ice, sand or lava | New floor for the looks, `floor.grip` and `bounce` for the feel |
| Things that push, block or launch | Elements: [pieces.md](pieces.md#an-element) for the looks, [../engine/adding.md](../engine/adding.md#an-arena-elements-rules) for the rules |
| Something no arena file can say yet, such as lower gravity | A new field: [../content/](../content/README.md) |
| Another pitch shape, or more goals or hoops | Code: see the end of this page |

A crazy arena should be crazy in its scenery, numbers and elements first. That is cheap, and the ball
still behaves.

## Steps

1. Copy the nearest file in `content/arenas/`, or press Copy in the arena tool. By hand, `id` must be the
   same as the file name, or the tool refuses to open it.
2. Set `pitch`, `goal` and `hoop` inside `limits` in `content/config/arenas.json`. The hoop has to be
   above the goal, stick out further than its radius, and the goal has to fit between the corners. If an
   idea needs more than a limit allows, change the limit in config, not in code.
3. Set the camera next, because the scenery fits itself to it. "Fit the whole pitch in" in the tool, which
   is `cameraForWholePitch()`, keeps the angle and moves the camera until the pitch and both goals show.
   For a pitch too big for the camera's limits it takes a wider view as well. Do it after every change of
   pitch size: no test notices a goal that is out of the picture.
4. Choose `floor.style`, a file name in `src/presentation/floors/`, and its colours.
5. List `scenery`. One entry is one piece with all its `places`; use a second entry only for different
   settings. Leave out anything that is as usual: `{ "x": 4 }` is a whole place. The tool ticks pieces and
   changes their settings but cannot move them, so write `places` in the file. Unticking one adds
   `"hidden": true` and keeps its places. In a copied arena, `z`
   follows the fence when the pitch gets wider, but `x` does not spread when it gets longer.
6. Match the `sky` piece and `light`. They are separate, so a night sky does not make the light dark.
   Keep players and ball easy to pick out from the floor: that matters more than mood.
7. Place `elements` in pairs, one the other turned half way round (x and z swap sign, turn plus 180), so
   neither team gets a better pitch. Nothing checks this. Keep them out of the goal mouths, off the middle
   spot and off the kick-off places. Those are shares of the pitch in `game.formations`;
   `startingSpots()` turns them into metres. The other team's are the same with both signs swapped.

## See it and test it

1. `npx vitest run arena config`. The `config` part checks that every arena file loads, and names the bad
   field of one that does not. The `arena` part checks the shape and the pieces, but only of arenas that
   load: a broken file is missing from it, and it still passes.
2. Refresh http://localhost:5280/tools/arena/ and pick it. It names any arena that would not open.
3. Press "Show walls" and check that the fence and scenery stay outside the lines.
4. Look at both goals and both hoops from the game camera, on a wide and a squarer window.
5. Take a picture with `node scripts/screenshot.mjs tools/arena/ my-arena --click="text=My Arena"`, using
   its name. Add `--fps` for the frame rate, on a quiet machine.

To make it the arena the game starts with, change `default` in `content/config/arenas.json`.

## Another shape of pitch

Today every pitch is a flat rectangle with round corners, with one goal and one hoop at each end. For
anything else, these have to change together:

- `src/content/arena.ts`: what the file can say
- `src/simulation/arena_shape.ts`: walls and ends. Keep the pitch on the left of every wall and the
  outline closed; `tests/unit/arena.test.ts` checks both
- `createWorld()` in `src/simulation/world.ts`, `inGoal()` in `ball.ts` and `keepOut()` in `player.ts`: all three
  take whatever is past the end of the pitch along X to be the inside of a goal
- `src/presentation/arena/outline.ts`, `ground.ts` and `markings.ts`: the floor and lines work out the
  edge again, with smoother corners
- `sides()` and `farSide()` in `src/presentation/scenery/shared/backdrop.ts`: where the fence and crowd stand
- `src/simulation/formation.ts`: where players start
