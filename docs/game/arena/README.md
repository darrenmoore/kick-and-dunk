# Arenas

An arena is one file, `content/arenas/<id>.json`. It holds everything that differs between arenas: size,
walls, goals, hoops, floor, colours, camera, light, `scenery` and `elements`. The code draws whatever the
file asks for, so a new arena is mostly a new file.

- [pieces.md](pieces.md): add scenery, an element, a floor or a painting.
- [new-arena.md](new-arena.md): make a whole new arena.
- [gotchas.md](gotchas.md): what you see, why, and what to do. Read it before touching scenery.

The page that edits arenas is a tool: [../tools/](../tools/README.md). To add a field to the arena file:
[../content/](../content/README.md).

## From file to picture

1. `parseArena()` checks the file and fills in left-out places. One bad field refuses the whole file.
2. `arenaShape()` turns the sizes into everything the ball can hit: walls, posts and bars, nets, rims and
   backboards. `createWorld()` adds the elements that stand on the pitch.
3. `createArenaModel()` builds the floor, the goals, then every piece in `elements` and `scenery`. Its
   `show()` rebuilds only the parts whose own fields changed.
4. `aimArenaCamera()` puts the camera where the file says, looking at the middle of the pitch.

+X points to the right goal, +Z to the camera, +Y up. 0,0,0 is the middle of the pitch, on the ground.

## Three things kept apart

| | What it is | Where |
|---|---|---|
| **Shape** | What the ball hits and scores in | `src/simulation/arena_shape.ts`, `world.ts` |
| **Looks** | Floor, lines, goals, light, camera | `src/presentation/arena/`, `floors/`, `lighting.ts` |
| **Pieces** | Things added to it. Scenery is only for looks; elements are part of play | `src/presentation/scenery/`, `elements/` |

Goals are drawn from `arenaShape()`. "Show walls" in the tool, and "Show what the ball hits" in the game's tuning
panel, draw what the simulation really uses, elements included. The walls themselves are invisible: the
fence stands a little further out, and is only a piece. In play they have no top.

An element is two files with the same name: how it looks in `src/presentation/elements/`, and what it does to
the ball and players in `src/simulation/elements/`. A test fails when one has no partner. How the rules work is
in [../engine/](../engine/README.md).

## Files to open

Short paths are inside `src/presentation/`.

| For | Open |
|---|---|
| What a file may contain, and its checks | `src/content/arena.ts`; limits are in `content/config/arenas.json` |
| What a piece or a floor is | `arena/piece.ts` |
| How pieces are found and their settings read | `arena/registry.ts` |
| Building, rebuilding and freeing | `arena/model.ts`, `arena/dispose.ts` |
| Goals, nets, backboards and their wobble | `arena/goals.ts` |
| Ground, lines and glowing edge, on any floor | `arena/ground.ts`, `arena/markings.ts`, `arena/outline.ts` |
| Neon lines that glow | `arena/strips.ts` |
| Fitting scenery round the pitch and camera | `scenery/shared/backdrop.ts` |
| Joining shapes, drawing textures, movement | `scenery/shared/build.ts` |
| Where players stand at kick-off | `src/simulation/formation.ts` |

## What must stay true

- What she sees is what the ball hits. Take anything about walls, goals or hoops from `arenaShape()`.
- Everything fits any size of pitch, goal and camera, because all of them are sliders, and because she picks a
  [size](../match/arcade.md#pitch-size) in Arcade. Read sizes from the
  arena you are given.
- Looks never change play. `update()` and `onScore()` move pictures only: the same match has to come out
  the same with no screen.
- A whole arena stays within about 60 draw calls and 60,000 triangles, because ten players have to be drawn
  as well, on a modest built-in graphics chip. Nothing counts them for you. One `Mesh` or `InstancedMesh`
  is one draw call, and one with `castShadow` is drawn twice. Triangles in an `InstancedMesh` count once
  for every place.

## Do

- Check every change in every arena, from the game camera, with players standing in it. It has to look
  right there; a free look around may show the edges.
- Drop scenery and glows when `quality` is `low`. Always draw floors, goals and the solid part of an
  element, or people would play against things they cannot see.
- Put a difference between arenas in the file, as a piece's setting or a place.

## Do not

- Do not add lights or postprocessing. Each costs time on every pixel, in every arena. Fake a glow with
  `glow()` from `scenery/shared/build.ts`, or `neon()` from `arena/strips.ts`.
- Do not put scenery between the camera and the pitch, because it hides the ball. The low front crowd is
  the exception: it works out how high it may reach.
- Do not load picture files for scenery. Draw them on a canvas with `drawn()`, so their colours can be
  settings. A big one with thousands of little shapes: [`crowded`](../match/arcade.md#fast-and-nothing-left-behind).
