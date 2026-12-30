# Changing how players look

## Before you draw

**Sizes.** Body parts are measured in body heights from their own joint. Everything on the head is measured
in head radii from the middle of the head. Points are x to the player's left, y up, z out of the face.
`headPoint(turn, rise, lift)` in `head.ts` gives one by direction: `turn` 0 is the nose and 90 the left ear,
`rise` 90 is the crown, `lift` is how far above the skin.

**Shapes.** `Sculpt` has `ball`, `rod` (a bendy tube), `lathe` (a turned shape) and `add` (any surface).
List the steps of a `lathe` from the top down. With `add`, the surface must run right with `u` and down with
`v`, seen from outside. Otherwise it is inside out: dark, or you see its far side. Use `1 - u` to turn it
round, as the lens in `goggles-up` does.

**The face is a picture**, drawn in degrees from the middle of the face with y up. Face paint draws on it.
Stay inside `FACE.area` in `artwork.ts`, or clip as `goggles` does: the shirt number is in the same picture,
so paint that goes over the edge turns up on the shirt.

**There are several faces side by side in that picture**, one for each entry in `faces.ts`. `model.setFace(id)` only slides
along to another, so it costs nothing at any moment. Paint from extras goes on all of them.

**Eyes and brows are worked out**, from the hair colour (`characters.look.face.eyes`) and the build, in `look.ts`. Only the exact
swatches have eyes of their own. Anything next to one, such as `#e8b23a` instead of the yellow, gives brown eyes.

## Add a face

1. `faces.ts`: add an entry to `faces`, saying how open the eyes are, and how the brows and mouth sit.
2. There is a cell for each in the picture (`ACROSS` and `DOWN` in `artwork.ts`), and the last is the shirt number's. When
   they are full, make room for another row; `materials.ts` follows by itself.
3. Look at it on dark and light skin, and from game distance: only brows and mouth are seen there.

## Add a hair style

1. `hair.ts`: add an entry to `hairStyles`. The key goes in player files. Copy the nearest style: `ponytail`
   for a tail, `plait` for a string of balls, `pigtails` for one on each side, `bun`, `spiky` for spikes, `curly` for balls, `long` for
   hanging locks.
2. Start with `brush.scalp()`, so no bare head shows, then add locks.
3. Pick the right brush for hats and bands:
   - `brush` itself is pressed in under whatever is worn. Use it for hair lying on the head.
   - `brush.loose` is never pressed, so no extra can move it. Use it for tails that hang out of a cap.
     Anything else you draw with it on top of the head sticks out through a cap. Keep it away from the
     face, and from where headphones cross the head.
   - `brush.curl` moves a whole ball in, keeping it round. `brush.ball` presses point by point, which
     crumples it into shards. Only the bun uses it, because a bun moved in whole vanishes under headphones.
4. Give it a big, uneven outline. Equal lengths ending in a straight line read as a helmet, and one smooth block as a top hat:
   that is why `flat-top` is made of curls.
5. [Check it](checking.md) with every extra.

## Add an extra

1. `extras.ts`: add an entry to `extraParts`, with a `label` and where it is `worn`. In [Dress up](../my-player/README.md) there is room for one thing
   in each place, and that is its tab there. The rest is optional:
   - `build` adds shapes to the joints.
   - `paint` draws over the finished face. `stripe-paint` is the simplest example.
   - `hair` presses hair in where the extra sits. For something around the head, `pressedBy(level, half,
     tight)`; pass `true` last for a hat, which covers everything above its rim. For a thin band over the top, `underBand`. For something in one spot,
     limit it by direction, as `goggles-up` does.
   - `hands` says how many times bigger it makes the hands. Without it they sink into the ground.
2. For a band, use one `Level` for both `strap()` and `pressedBy()`, so the hair is pressed where the band
   is. `tight` is how far out the hair may reach, with the skin at 1. The strap's `lift` must beat
   `tight - 1` by at least `SLACK` in `hair.ts`, or curls poke through.
3. If a strap joins something at the front, pass `open` to `strap()`, or it runs across the face. Make
   the opening stop where the front part begins, as `goggles` does.
4. An extra cannot ask which hair style or other extras are worn, so one place has to suit them all. Keep it
   clear of everything drawn with `brush.loose`. If it can sit where a cap, raised goggles or headphones
   also sit, give it more `lift` than they have, and a part that reaches down to the hair, or it floats when
   they are not worn.
5. Order in the list is the order of drawing and painting, whatever order the player file has.
6. [Check it](checking.md) with every hair style, and with each other extra on the head.

Neither list needs anything in the tool or in Dress up: the buttons, cards and "Surprise me" read them.

**Capes and wings** hang on `spine`, so they lean with the body and do not flap. Draw both sides, a hair apart, because she is seen from everywhere,
and keep clear of `TORSO.depth` in `body.ts` or the shirt comes through. In a slide the hem goes into the ground, where nobody sees it.

**Hair of many colours** (`hair.more` in a player's file) takes its colour from where it is on the head: `tonesAt()` in `hair.ts`. A style that uses
`lock`, `ball`, `curl` and `link` gets it by itself. One that paints with `brush.color` stays in the first colour.

## Add a player

Use the character tool: Save writes the file. By hand, copy a file in `content/characters/` and keep the file
name the same as its `id`. An unknown `team` leaves the player out of the game; an unknown hair style draws
`DEFAULT_HAIR`, and unknown extras are skipped. Gloves are an extra, so give them to a keeper yourself.

The arena tool has room for one side of each team, so in a full team a new player is either not shown there or
pushes somebody out. `load()` in `tools/arena/main.ts` decides who goes first.

## Add something new to the player file

Eye colour is the likely first one: today it follows from the hair colour.

1. `src/content/character.ts`: add it to `Character` and `parseCharacter()`. When it is missing, fall back to
   the value in `characters.new`. A required field would throw on every player already saved, and the game
   would leave them all out.
2. `content/config/characters.json`: a value in `new`, and limits or swatches.
3. Use it. Colours go through `Look` in `look.ts`, which every face is drawn with. Sizes go to `skeleton.ts` and `body.ts`.
4. If it changes how far the body reaches, add it to `Frame` in `src/presentation/animation/floor.ts` and to
   the call in `skeleton.ts`, or that body sinks into the ground or floats.
5. `tools/character/panel.ts`: a control for it (body sizes are the `SLIDERS` list). Then
   `src/presentation/characters/surprise.ts`, which lists what it changes.
6. `tests/unit/character.test.ts`: the new field survives, and a file without it still loads.
