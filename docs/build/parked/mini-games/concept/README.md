# The scratch page of the pictures

Not part of the game, and nothing here is checked by the typecheck or the tests. It is kept because the positions, poses, camera places and shapes in `stage.ts` took a while to get right.

- `stage.ts`: one function for each picture. `turned()` is the one to build on for looking along the pitch. `along()` turns the pitch instead: fine for a still, and not for a game, because then nothing in the simulation fits.
- `pick.html`: the page with the games. `shoot.mjs` takes the pictures, `turned.mjs` the same view in all arenas.

To run it, copy the folder to `temp/minigames/`, make `temp/minigames/out/`, and have `npm run dev` running. Then open `/temp/minigames/index.html?scene=penalty` or run `node temp/minigames/shoot.mjs penalty`. After a
change to `stage.ts`, change the `?v=` in `index.html`.

Delete this folder when all the games are built.
