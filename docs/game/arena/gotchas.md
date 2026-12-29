# Gotchas: arenas

## Placing things

**A palm tree stands on the grass, or a boost pad is outside the pitch.** Scenery measures `z` from the
far fence, elements from the middle of the pitch. That way scenery moves back when the pitch grows.

**A distant thing is missing or cut off.** The game camera looks down so far that the horizon is above
the picture, which at the fence ends only a few metres up. So sky and city hang just behind the fence,
like a painted cloth, and the sky hides the foot of whatever is behind it. Use `backdrop()` for anything
far away and multiply sizes by its `scale`; do not place it at its real distance.

**Something in the sky does not show, or is behind the wrong thing.** Only a thin strip of sky shows, a
few metres high, and its height differs with each arena's camera. So make a height setting a share of the
strip, not metres. The strip starts at the `horizon` from `backdrop()`. There is no helper for its top. It is
the camera's height, less its distance to your `z` times the tangent of the angle in `bottomOfPicture()` with
half the field of view taken away instead of added. For what goes in front of what, compare the depths that
`sky.ts`, `city.ts` and `treeline.ts` give `backdrop()`.

**You want to see more landscape.** A high wire fence takes half of the strip above the pitch. `lantern-rail.ts` is low, so the ground
from the fence to about 4.5 metres behind it shows too: room for a river, boats, a garden. In a match the score covers the middle
third of the sky, so put tall things to the left and right.

**You want real depth behind the fence.** `diorama()` in `shared/diorama.ts` gives a `Group` in which you build in real metres, seen
from 70 metres up; it is squeezed into the 5 metres before the sky. Its matrix divides by distance, so every mesh in it needs
`frustumCulled = false` and a material without light. Let the floor stop at the roof's edge, as `wooden-court.ts` does, or it hides
the streets. Small windows far away turn into crosses: `metropolis.ts` makes them larger with distance.

**Which part of the strip does she really see?** With the Follow camera, only what is from the rail to about 3.2 metres up beside the
fence, and the score covers the 4 metres to each side of the middle down to about 2.1. So what matters goes low and near, or more than
6 metres to the side. A person 5 metres tall on the nearest roof of the diorama is about right: true sizes are too small to see.

**The colours of the sky hide behind the landscape.** `sky.ts` runs from low to high in 2 metres above its own horizon. When a city or
hills cover that, only the top colour is left. Move the colours up with its setting `raise`.

**A light should show in water.** Do not draw the scene twice. `temple-river.ts` looks up its painted bank where the line of sight goes
after it bounces, and `sky-lanterns.ts` lays each reflection on the water where the eye would see it.

**The city looks wrong in Look around.** For the same reason. It only has to look right from the game
camera.

**Turn goes the other way.** `turn` is in degrees, anticlockwise seen from above. At 90, what pointed to
the right goal points away from the camera.

**Moving one piece leaves another behind.** Some pieces only fit together by numbers in the file: the
train's `y` and the bridge's height, the fence's "Starts this high" and the concrete wall's height, a
banner's `y` and the top of the fence. Change both.

**Changing a place does nothing.** Sky, city, treeline, fence, wall and crowd fit themselves round the
pitch and ignore `places`. The train ignores only `turn`.

**Flat things flicker into the ground.** The lines lie just above the floor (`LIFT` in
`arena/markings.ts`). Lay anything flat higher than that.

**A ball bounces off the air beside a post or rim.** `arena/goals.ts` has its own copy of how thick the posts and
rim are and where the net bends. `arena_shape.ts` has the ones that count (`POST`, `RIM`, `NET_ROOF`). Change both,
and compare them with "Show walls".

## Files

**A setting in the file is ignored.** A piece's setting that is misspelt, out of its range or the wrong
type silently becomes the default (`settingsFor()`). Renaming a setting in code does the same to every
saved arena, so change the files too.

**A piece is missing.** Unknown pieces are skipped with a warning in the console. An unknown
`floor.style` becomes grass, with no warning.

## Building pieces

**Tests fail with "document is not defined".** Tests import every piece in Node. Call `drawn()` inside
`build()`, never at the top of the file.

**A piece vanishes after a rebuild.** The old `object` is taken out of the scene, and everything in it
freed, soon after the new one goes in. Never return a mesh, material or texture kept from last time. To
keep a slow drawing, keep the texture and give each build a `.clone()`.

**A piece does not follow a change.** It is rebuilt only when its own entry, the quality, or a field of
the arena that it read changes. A number it read with `cfg()` is not noticed. The opposite also happens:
`{ ...arena }` reads every field, so any change rebuilds it.

**Scenery lags behind a pitch slider.** On purpose: it waits until the slider rests, because its big
pictures are slow to draw. Floors, goals and elements do not wait, so they have to be quick to build.

**A piece that travels vanishes while it is still in the picture.** Three.js skips what it thinks is out
of view, and does not see movement made by `moving()` or by changing an `InstancedMesh`'s copies. Move the
object itself, or set `frustumCulled = false`.

**`joined()` gives nothing, or a crash.** All parts need the same attributes. Pass each through
`painted()`, and use `deleteAttribute('uv')` on all of them or none.

**Many small round things are slow, even with few draws.** `painted()` gives every triangle three corners of its own. `wood()` in
`shared/boats.ts` lets them share, which is about a third of the work. All parts given to `joined()` have to do the same: use
`shared()` on a shape you made point by point.

**A pattern on the floor is slow or can only be darker than the floor.** A floor's picture is multiplied by its colour, so gold on green
has to be a thing of its own. `jade-tiles.ts` lays all its flowers and its border in one draw. Cut each picture close, because
the see-through part costs as much as the rest, and use `groundMaterial()`, which looks up shadows cheaply.

**A thin line on water or far away breaks up and shimmers.** Use a soft bar from `glow()`, or make it wider.

**What an arena does at a goal is lost.** For about 2.5 seconds the match's own confetti fills the strip above the far fence. Put the
best part there after that, as the shoal in `carp-streamers.ts` does, and test with the real confetti. The camera is then near one
goal, with only 2 metres above the boards in the picture and the score over the middle of them. So keep faces under 1.2 metres above
the boards, and let what drives by stop beside the score at the end that scored, as `drum-float.ts` does.

**A place turns pale when it lights up at a goal.** Do not make everything brighter: make the rest darker, and light only the pictures.
The team's blue is as light as the sky, so `skyscrapers.ts` multiplies the team's colour by itself to get a deep one.

**Soft lights turn into white blots.** Give your own additive shader its strength in alpha, as `glow()` does. Put into the colour, the
change to screen colours at the end makes the faint edge far too bright.

**White nets get lost on a pale or busy floor.** Make the ground darker and calmer inside and round the goals. `raked-sand.ts` fades
its pattern out there in the same draw, and puts damp sand in the big box, on which keepers stand out too.

**Feathers look like fish.** A ring with a dark dot near the tip is an eye to a child. Use a bare stem, a broad round end and a plain
drop of a second colour (`carnival-feathers.ts`).

**Cut-out pictures get dark edges when they are small.** See-through dots are black. First fill the whole canvas with the main colour,
almost see-through, as `plume()` in `carnival-feathers.ts` does.

**A pale glow looks like lines on the pitch.** Light added to bright grass turns lime green. Use normal blending in a pale colour, and
soft uneven strokes that come and go, as the wind in `petals.ts`.

**People in the front crowd are cut off in a squarer window.** The ground hides their coats, and their cloth hides anyone who stands
behind it. `festival-crowd.ts` draws them all nearer the camera and as much smaller, which looks the same, and moves them only along
the cloth.

**Things that drift go through each other.** Give each kind its own strip of `z`. At Lantern River, from the fence: market boats and
elephant to 1.8 metres, flowers to 2.6, then the two long-tail boats.

**A slider on a moving piece stutters.** A number written into the code given to `moving()` makes a new
shader at each step. Pass it in `uniforms`, as `palm-tree.ts` does with swaying.

**A piece keeps the size of another arena.** `moving()` tells shaders apart by their code alone. Numbers you put in with a
second change of the shader have to be added to `customProgramCacheKey` too, as `petals.ts` does.

**Colours are too dark in your own shader.** End it with `#include <colorspace_fragment>`, as `sky.ts`
and `city.ts` do.

**Nets, glows or the fence show through each other.** See-through things are sorted by `renderOrder`, not
by distance alone. Use `ORDER`. For cut-out shapes such as leaves, `alphaTest`
avoids sorting altogether.

**The skyline changes shape on every visit.** Use `repeatable(seed)`, not `Math.random()`.

## Checking

**A backboard is a thin line.** Straight on, it is seen edge first from the side. `hoop.turn` swings both
boards towards the camera, and the shape turns with them, so it changes how the ball rebounds too.

**The frame rate looks bad.** The players and any other work on the machine count too, and a browser started
without `GRAPHICS_CARD` is always slow. Measure on a quiet machine, with and without the pieces you added.

**The test page goes blank or starts again half way.** Somebody else saved a file, and the dev server reloads every page. Build into your
scratch folder (`npx vite build --outDir temp/<name>/dist`) and hand those files to the test browser with `page.route()`.
