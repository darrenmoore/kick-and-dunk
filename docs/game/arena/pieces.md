# Adding a piece, a floor or a painting

Files are found by themselves: no list to edit, and no work in the arena tool. The file name is the name
used in arena files, so use lower-case words joined by dashes. One default export per file.

## Scenery

1. Copy the nearest piece in `src/presentation/scenery/`:
   - stands in many places: `floodlight.ts`, or `palm-tree.ts` if it moves
   - runs round the pitch: `fence.ts`
   - far away: `city.ts`, or `treeline.ts` for a painted one
   - hangs or is painted on the fence: `banner.ts`, `mural.ts`
   - drives past: `train.ts`, or `long-tail-boat.ts` for several in one draw
   - rises in the air, and many more at a goal: `sky-lanterns.ts`
   - a whole city to look down on, with real depth: `skyscrapers.ts` and what goes with it (`city-traffic.ts`, `blimp.ts`,
     `big-screen.ts`, `parade-puppy.ts`), all inside `diorama()` from `shared/diorama.ts`. The roofs she sees most are a list in
     `shared/rooftops.ts`: to put something else on one, change its entry
   - things beside the court, for wide windows: `court-side.ts`
   - water that shows what is behind it: `temple-river.ts`, painted by `shared/temples.ts`
   - an animal that blinks, moves its trunk and does something at a goal: `bathing-elephant.ts`
   - drives by only at a goal, stops there to dance, with people on it: `drum-float.ts`, whose people are from `shared/dancers.ts`
   - waves that roll up a beach: `beach-sea.ts`; something whose tail follows where it has been: `kites.ts`
   - one of the players from `content/characters/`, watching: `guest.ts`
   - people in front: `crowd.ts` with glow sticks, `festival-crowd.ts` with fans, `lantern-crowd.ts` with lights held up
2. Wrap it in `definePiece()` with a `label` a child understands, and its `settings`. Each makes its own
   control in the tool: `number` a slider, `color` a colour picker, `switch` a button that stays down,
   `choice` a list. The defaults should look right in Sunset City with nothing changed.
3. Set `startsAt` if all zeros is a bad place to appear when someone ticks it.
4. In `build()`:
   - If it uses `places`, pass them through `fromFence()`: scenery measures `z` from the far fence, 0 on
     it and negative behind.
   - If it fits itself instead, use `sides()` to go round the pitch, or `backdrop()` for far-away things.
     For anything in the sky, first read "Something in the sky" in [gotchas.md](gotchas.md).
   - Join shapes with `painted()` and `joined()`, then draw every copy at once with `atPlaces()`.
   - Give anything see-through a `renderOrder` from `ORDER`, or it may be drawn over the nets.
   - For `low`, leave out glows, or return an empty `Group` if the scene survives without it.
5. If it moves, return `update(seconds)`. To sway or wave, bend the shape on the graphics card with
   `moving()`, which is cheaper than moving parts one by one. To travel, change the position of the
   `Mesh`, as `train.ts` does. If it celebrates, return `onScore(side)`: see `crowd.ts`.
   If it follows [how exciting the match is](../excitement/README.md), return `onExcited(how)`, which is called for every picture with a number from 0
   to 1. For a crowd, put `HOPPING` from `scenery/shared/excited.ts` where `cheer` was in the shader.

So that several pieces feel the same wind, read `gustAt()` from `scenery/shared/blossom.ts` in the code you give to `moving()`.

For flowers and leaves, `puff()` in `scenery/shared/blossom.ts` dabs on a ball of them. When several solid cloths hang behind
each other, give them the `renderOrder` numbers of `NEAREST_FIRST` there, or the far ones are worked out and then painted over.

Helpers for several pieces go in `scenery/shared/`. A helper directly in `scenery/` would be taken for a
piece and listed in the tool.

## An element

As for scenery, but in `src/presentation/elements/`, starting from `boost-pad.ts` or `barrier.ts`, with
these differences:

- `places` are pitch coordinates from the middle. Do not use `fromFence()`: the rules read the same
  places and would disagree with the picture.
- Say in a comment which way it points at turn 0, because its rules have to agree.
- Set `castShadow` on the solid part if it stands up, or it seems to float.
- Do not set a `renderOrder`. `ORDER` is for what stands behind the pitch, and draws before the nets.
- At `low`, drop only its glow.
- It needs rules too: [../engine/adding.md](../engine/adding.md#an-arena-elements-rules). Keep its size there and
  import it here, because the simulation may not import from the looks. `barrier.ts` and `boost-pad.ts` still have
  their own copy of their size, so for those change both.

## A floor

1. Copy `street-court.ts` (one colour with a shine) or `grass-stripes.ts` (striped) in
   `src/presentation/floors/`.
2. List its `colors`. An arena file stores them by position, so never reorder them: every saved arena
   would change colour. Add new ones at the end.
3. Build the ground with `groundGeometry()`, which already follows the corners and runs past the goals,
   and colour it from `floorInks()`. Set `receiveShadow`, and `renderOrder` to `ORDER.ground`, which saves
   drawing what the players and crowd cover. Its texture coordinates are metres, so `map.repeat` is 1
   divided by the size of a tile, and a tile has to join up with itself.
4. Add `pitchMarkings(arena)` to what you return. Without it there are no lines.
5. Draw its texture once and hand out clones, as those two floors do. Floors are rebuilt on every step of a
   pitch slider.

Grip and bounce are not part of a floor's looks. They are numbers in the arena file.

## A painting

Add an entry to `pictures` in `src/presentation/scenery/shared/pictures.ts`: 100 high, `width` wide,
drawn round 0,0 with y down, using only the `inks` it is given. It then appears in the picture list of
every banner and mural. Words are drawn from `LETTERS`, which has only the letters used so far, so add
the ones you need.

## See it and test it

1. `npm run typecheck`, then `npx vitest run arena`. `arena-build` builds every piece and floor by
   itself, on High and Low and with each setting at both ends, and looks for crashes and numbers that are none. It has no graphics card, so
   it knows nothing about shaders or about how it looks. For an element, also `npx vitest run elements`.
2. Open http://localhost:5280/tools/arena/ and tick it, under Scenery or Things to play with.
3. Drag each of its settings to both ends, then Pitch, Long and Wide to both ends. Nothing may stand on
   the grass, float, or be cut off.
4. Try Low quality, Look around, both Goal! buttons, and the other arenas.
5. Add it to an arena file with real `places`, because the tool cannot move pieces. Then take a picture
   and compare it with the ones in `docs/build/done/initial/`:
   `node scripts/screenshot.mjs tools/arena/ my-piece --size=1920x1080 --click="#full"`
