# Gotchas: effects and graphics

**Pieces vanish when the middle of the effect is off the screen.** Three.js measures an `InstancedMesh` once,
and does not notice the pieces moving. Set `frustumCulled = false`.

**A flat burst is cut off along the bottom.** A sprite faces the camera, so near the ground its lower half is
under the grass. It looks like a flash standing on the ground, which is fine for a kick. Turning off
`depthTest` cures it, but then it covers the ball.

**The ball stays in front of the kick burst** only because the burst is drawn at the middle of the ball. Move
it towards the camera and it hides the ball.

**Something flat on the grass has stripes in it from far away.** The two are too close together for the graphics card to tell apart. Give its
material `polygonOffset`, as `star-ring.ts` does. Lifting it higher makes it float in a low camera.

**A team's blue or red looks grey.** Colours are mixed in linear light, so a little white goes a long way:
a quarter is already pastel.

**Faint lines show inside the big letters.** The font's letters are made of overlapping pieces, and an outline
follows every piece. Paint the outline first and the face over it, as `lettering.ts` does.

**A graphic loses its place or font once it is shown.** `show()` set `className`, and with it threw away the classes
`addGraphic` gave it. Use `classList` or `dataset`.

**A graphic measures slow once and fast the next time.** Other programs share the graphics card. Take turns with
"nothing" several times over, and believe only what is the same each time.

**A graphic has no style at all, and the dev server sends its CSS empty.** The server read the file in the moment
it was being written. Save the file again.

**"Cannot access … before initialization".** A file that a registry finds imports something from that same
registry. Keep helpers in a file of their own, as `mirrored.ts` is.

**Text in an SVG ignores its `font-size`.** CSS wins over the attribute, and `font: inherit` sets the size too.
Inherit only family, style and weight.

**A graphic is somewhere else in the library than in a match.** Only close up, where the page puts it in the
middle and makes it bigger. Game view uses the real place.

**`?at=` shows something that has already gone.** The time is past its end. `effects.json` says how long each
effect lasts; the big words are in there as well.

**The page uses more memory after every match.** Painted letters are kept for the next time, and while they are still in an old page
they keep that page, and everything it listens to, with them. Whoever takes away a page with big letters calls `takeLettersOut(page)` first,
as `ending.ts` and `play.ts` do.

**Little faces look as if they cry black tears.** The dark line round things is drawn round every small part too. Things that lie on
something else, such as eyes, get a `createMany()` of their own with `line: 0`, as in `effects/shared/people.ts`.
