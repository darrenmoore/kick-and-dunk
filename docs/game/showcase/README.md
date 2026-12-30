# The title, and players posing close up

`createShowcase()` in `src/presentation/showcase.ts` puts real players on a real arena, posing, with nothing at
stake. The title, [the endings](../match/README.md) and [Arcade](../match/arcade.md) use it, and any screen that wants players close up can. Its numbers are in
`content/config/showcase.json`.

```text
src/game/main.ts            title, menus, the wipe, and starting and leaving a game
src/game/night_street.ts    how the arena is dressed for the title and the endings
src/game/menus/
  title_scene.ts            who stands where on the title
  front_page.ts, title.css  the logo landing, Campaign, Arcade, and a row with Practice, Teams and Settings
  logo.ts                   the logo as shapes
  wipe.ts                   the bands that hide one screen changing into another
src/presentation/
  showcase.ts               players, balls, blinking, tricks and the camera
  showcase_shine.ts         the wet floor
  showcase_neon.ts          the lit goals
```

## Make a screen with players on it

1. Give `createShowcase()` an empty container that fills the picture, an arena, the quality, a `cast` and a camera.
2. Keep the container out of sight until `ready`, or players turn up one by one.
3. Use `play()`, `setFace()`, `effect()` and `onScore()` while it runs. A clip that loops goes on until another is
   asked for; one that ends goes back to what that player was doing.
4. Ask for effects it will need with `makeReady()` before `ready`, or the first of each holds up the picture.
5. To move somebody, call `place(id, { x, y, z, turn })` from `onFrame(seconds)`, which runs before each picture. `look(view)` moves the
   camera in the same way. An effect with a `follow` (`{ who, by }`, by `feet`, `hands` or one hand) goes along with somebody.
6. In a place in the sun, give it `shine: 0`, or the wet floor is white with light. If the camera stands inside the pitch and far scenery is too
   big or fails, give it another `skyFrom`: the camera that the scenery is hung for.
7. Somebody else comes on with `arrive(member)` and goes with `leave(id)`. `goTo(arena)` makes another arena out of sight, a piece for each picture, and says
   whether it came: not if you asked for yet another one meanwhile. The last few stay (`showcase.arenasKept`).
8. `dispose()` it before a match starts. Two 3D pictures at once are too much for this computer.
9. Whoever holds a ball does so because their clip has `ball`: see [animation.md](../character/animation.md).

Low, close cameras show up two things: heads all line up with the camera's height, so players further back need to
stand beside the ones in front and not behind them, and hair is wide. Look at a picture after moving anybody.

## Gotchas

**They hardly jump before the title goes.** That is meant: the wipe comes over them after `cheerMs`, so that the next page is there sooner.

**Somebody else stands in front on the title.** That is whoever she chose to be in Arcade, and the one who has that place in the list goes to theirs.

**The arena is not the one in the match.** `asStage()` shortens the pitch so both goals fit, and tells the scenery about
another camera, because far scenery is a small painting hung just behind the fence for the game's high one. The
crowd in front of the pitch leaves itself out for a low camera.

**The first moments are slow if anything is drawn before `ready`.** Every part's shader is then compiled in the middle of
a picture. The scene stays invisible until all players are made, then `viewport.prepare()` does it once.

**Specks where two things almost touch.** The camera's `near` is 1 so that depths stay apart. Do not bring it closer.

**`setRim()` is for every player on the page**, and making a player puts it back, so it is set after each one.

**The logo costs frames if its layers stay apart.** Each part moves by itself while it lands. After that the browser
should flatten them into one, so do not give them `will-change`.
