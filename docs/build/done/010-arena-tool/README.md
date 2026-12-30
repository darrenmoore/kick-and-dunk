# 010 Arena tool

The first arena, looking like `game-screen.png`, on a page where it can be adjusted, built so that
crazy new arenas can be added later.

**At the end:** open `/tools/arena/` and see the pitch from the game camera, with the players from 001
standing in position. A second one, the night-time street court from
`../initial/play.png`, proves that adding an arena means a new file and new scenery, nothing else.

## How arenas are put together

There will be lots of scenery and playable elements later, so both are lists that grow without touching
the rest of the code.

- **An arena is a file**, `content/arenas/<id>.json`: size, walls, goals, hoops, floor (grip and bounce),
  camera, colours, `scenery` and `elements`.
- **Scenery** is only for looks: palm trees, crowd, skyline, a passing train. **Elements** change play:
  boost pads, barriers, whatever crazy things come later.
- Both use the same entry: which `piece`, all the `places` it stands (position, turn, size), and its
  `settings`. Forty palm trees are one entry with forty places, drawn in one go.
- **A piece is one code file** in `src/presentation/scenery/`, found by itself: a label, its settings with
  defaults and limits, how to build it, and optionally how it moves and how it reacts to a goal. The tool
  makes sliders and switches from those settings, so a new piece needs no work on the tool.
- An element also has a rules file in `src/simulation/elements/`, saying what it does to the ball and
  players. The rules arrive with 020; until then elements can be placed and seen.
- A piece named in a file but missing from the code is skipped with a warning, never a broken arena.
- Walls, goals and hoops come from `src/simulation/arena_shape.ts` for both the game and the tool.

## The page

The arena in the real game camera, a button for a free look around, and sliders for the few things worth
tuning: pitch size, goal size, hoop height, camera height and angle, sunset colours. Save writes
`content/arenas/`.

## Decisions

- The pitch is 18 x 11 m, not the roadmap's 36 x 22, so the whole of it fits on screen with players the
  size they are in `game-screen.png`. It is a setting in each arena's file, so try others while playing.
- The camera belongs to the arena, because a different pitch needs a different view.

## Steps

- [x] Striped grass, white markings, glowing edge line: blue end, pink end
- [x] A goal at each end with a hoop and backboard above it
- [x] The game camera: side on, from above, whole pitch in view
- [x] Fence, banners, floodlights, sunset sky, city and palm trees
- [x] Crowd along the front, kept clear of the pitch
- [x] The list of pieces in the panel: show or hide each one, and change its settings
- [x] A see-through view of the walls, goals and hoop areas the game will really use
- [x] The street court: dark shiny floor, neon lines, train and bridge behind, with a list to pick from
- [x] A low quality setting that drops scenery, never walls or goals
- [x] `docs/game/arena/`: how it works, how to add scenery, elements, floors and arenas, gotchas

## Left out

Dragging things into place (edit the numbers for now), undo, snapping, and the crazy arenas themselves.

## Done when

- [x] Both goals and both hoops are easy to see from the game camera
- [x] It reloads exactly as saved
- [ ] It holds 60 frames a second with ten players standing in it. Mostly does (51 to 60 at 1672x941 with other
      programs running): `optimisations` measures it on a quiet machine and has the optimisation pass
