# Checking a change to players

`npm run typecheck` and `npx vitest run animation character config` cover clips and files only. No test looks
at hair, extras or faces, so passing says nothing about them.

## Look at it

1. The character tool: close up from all sides, then its Game view. Try the ends of all three body sliders.
2. A new style, extra or clip needs more than one player at a time, so make a contact sheet: a page in
   `temp/<name>/index.html`, which the dev server serves at `/temp/<name>/`.
   - `src/presentation/characters/portrait.ts` shows how to build, pose, light and draw one player.
   - Put them all in one scene in a grid, because a browser allows only a few 3D canvases at once.
   - Read the style, extras, clip and angle from the address, so one page makes every picture, and take them
     with `scripts/screenshot.mjs`.

What to put on the sheet:

- **Hair:** with every extra. **An extra:** with every hair style, and with the other extras on the head.
- **From** the front, at an angle, the side and the back. In a match players face every way. Add the front
  close up, for hair showing under a rim.
- **In the run, dunk and dive clips**, for things that cut into an arm or the ground.
- **A clip:** its key moments as stills from the front, side and back, on a slim player with the biggest head,
  a wide one, a keeper with gloves, and one with pigtails.

## Measure without a browser

This answers "does this poke through that?" for every mix at once. It does not replace looking.

Write a throwaway test, `temp/<name>/tests/<any>.test.ts`, and run it with
`npx vitest run --dir temp/<name> --reporter=verbose`. Without that reporter, Vitest may hide what it prints.

- **Poses:** `createSkeleton()` works as it is. Set a pose, call `root.updateMatrixWorld(true)`, and ask the
  joints where they are, as `tests/unit/animation.test.ts` does.
- **Shapes:** `createCharacterModel()` needs a browser to paint the face, but its pieces do not. Pass a
  `Sculpt` to `createBrush()` or to an extra's `build`, and its own `build(1)` gives the shape. Aim a ray at
  the middle of the head from outside: whatever it meets first is the one on top.
