# Players: how they look and move

A player is one small JSON file, drawn entirely by code: no model files, no rig, no animation files. Hair,
extras and animations are three lists, and adding an entry to one is most of the job.

- [looks.md](looks.md): add hair, an extra, a player, or something new a player file can say.
- [animation.md](animation.md): how clips work, adding one, and what the game must know to play them.
- [checking.md](checking.md): what to look at after a change, and how to measure without a browser.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

The page for making players is a tool: [../tools/](../tools/README.md). Saved files, settings and team
colours: [../content/](../content/README.md).

## From file to moving player

1. `content/characters/<id>.json` is checked by `parseCharacter()` in `src/content/character.ts`.
2. `createCharacterModel()` in `src/presentation/characters/model.ts` builds the player and returns
   `{ root, joints, setPose, setFace, dispose }`. `root` is the point between the feet, facing +Z. Whoever owns the player
   moves and turns `root`; poses only move what is inside it.
3. `createAnimator(model.setPose)` in `src/presentation/animation/animator.ts` plays clips by name and
   blends between them. Call `update(seconds)` every frame.

`tools/arena/squad.ts` is a short example of steps 2 and 3 for a whole team. In a match,
`src/presentation/match/player.ts` does it, from what [the engine](../engine/README.md) says each player is doing.

## Files to open

In `src/presentation/characters/`:

| File | Holds |
|---|---|
| `model.ts` | The order a player is put together. Start here |
| `hair.ts`, `extras.ts` | The lists `hairStyles` and `extraParts` |
| `head.ts` | The head, straps around it, and `pressedBy()`, which keeps hair under hats |
| `body.ts` | Shirt, shorts, limbs, hands, shoes |
| `shapes.ts` | `Sculpt`, the shape builder everything uses, plus `shade()` and `contrast()` |
| `artwork.ts` | The one painted picture per player: face and shirt number |
| `look.ts` | Every colour, worked out once from the player, team and role |
| `skeleton.ts` | The joints, and fitting a pose to this body |
| `materials.ts` | Cartoon shading and the dark outline |

In `src/presentation/animation/`: `clips.ts` (the list), `keyframes.ts`, `floor.ts`, `animator.ts`, and
`pose.ts`, whose comment says which way each joint turns.

Settings: `characters.json` (limits, proportions, swatches, shared colours, outline) and `animation.json`
(clip lengths, blend time, how high clips lift the body, when a foot or hand meets the ball, how far one loop of
the run goes).

## What must stay true

- One mesh per joint. Each is drawn three times (body, outline, shadow), which keeps a player just under 40
  draw calls, and there are ten on the pitch.
- **In a match on Low** the same pieces are one mesh for the whole body (`inOnePiece()` in `model.ts`), and round shapes have fewer sides (`lowDetail` in
  `characters.json`). From the camera of a match it has to look the same, and High never changes with it. Menus, endings and tools always show High.
  A match keeps the players it began with, also when she changes the quality in the pause menu.
- Every hair style works with every extra, and extras work with each other in any mix of places: one hat, one pair of glasses and so on.
  "Surprise me" picks them at random, so she will see every mix.
- Every style, extra and clip works on the smallest and largest body in `characters.limits`.
- Players are recognised from the game camera by outline and colour. Small detail is lost at that size.

## Do

- Judge in Game view first. A shape that only reads close up is not worth its triangles.
- Choose colours with `contrast()` where they sit on a kit or hair colour. She can pick any colour, and
  white on white disappears.
- Size arm and leg wear by `girth` and body wear by `build`, or it sinks into wide players.
- Give a flat or pointed shape `exact: true` if it looks wrong with fewer sides on Low, as the shoes and the butterfly wings did.
- Call `dispose()` on a model you are finished with. It frees the graphics memory and hands its material on
  to the next model.

## Do not

- Do not add a mesh to a joint for a new part. Draw it into that joint's `Sculpt`, which adds no draw calls;
  a separate mesh adds up to three for each player, and Low would not have it.
- Do not look for a joint's mesh from outside. Use `parts` to draw the body again somewhere else, and `cover()` for one more material over all of it.
- Do not rebuild a model during a match. Building one can take longer than a frame. Move and pose it.
- Do not rename the key of a hair style or extra. Player files save them by key, so saved players would
  quietly lose theirs. Change its `label` instead.
- Do not tune a pose or shape for one player. Every player shares them.
