# Adding a tool page

`<name>` is the tool, `<kind>` the folder in `content/`.

1. **Read the plan.** The stage's README in `docs/build/active/` says what the page shows and which few
   things are worth a control.
2. **Make the thing first.** Do "A new kind of saved file" in [content/adding.md](../content/adding.md); this
   page is its step 4. If the page has New, settings also need a whole blank one, like `new` in
   `content/config/characters.json`. The code that draws the thing goes in `src/presentation/`, so the
   game can use it too.
3. **`tools/<name>/index.html`.** Copy `tools/arena/index.html` and change the words. Keep the ids `stage`,
   `controls`, `notice`, `status`, `undo` and `save`: the shared code and CSS look for them. Link the shared
   `style.css` before your own. Your own must lay out `body` as a grid and give `main`
   `position: relative`, because the picture and the notice are placed inside it. It also needs the look of
   the list and its "not saved" dot.
4. **`tools/<name>/<things>.ts`.** Describe the kind with a `FileKind`, load with `loadEntries`, and write
   `problemWith`. `tools/arena/arenas.ts` is the example. `problemWith` runs the same parse function as
   saving, so whatever would be refused is explained before she presses Save. For New, take `newEntry` and
   `isUntouched` from `tools/character/players.ts`: a blank she has not touched is not unsaved work, so it
   gets no dot, no Undo and no question on leaving.
5. **`tools/<name>/stage.ts`.** Start from `createViewport` and `addLights`, then draw with the game's own
   model code. `show(draft)` only remembers the draft; the next frame builds it. That is what keeps
   dragging smooth. Free the old model when you build a new one (its `dispose`, or `disposeAll`), or every
   drag fills the graphics card. The camera starts at the origin: place it, and call
   `updateProjectionMatrix` after changing its `fov`. `src/presentation/player_stand.ts` shows one thing close
   up on the shared stand (`src/presentation/stand.ts`), which does all of that for you;
   `tools/arena/stage.ts` a whole pitch.
6. **`tools/<name>/panel.ts`.** Build the controls once with `createControls`. Each reads the current draft
   and hands back a changed copy; `show` swaps the draft and calls `refresh`. For a line with a label, a
   control and its value, use `sliderRow` and `colorRow` from `tools/shared/rows.ts`.
7. **`tools/<name>/main.ts`.** Follow `tools/character/main.ts` if the page has New, and it needs New if
   the folder can be empty, as it is for every new kind: the arena page shows no panel when nothing loads.
   Otherwise follow `tools/arena/main.ts`. Keep all of `load`, `undo`, `onDone` and `beforeunload`; each
   line there saves her work in some case. `onDone` shows the entry to the panel again because saving
   replaces the draft, with its id and a tidied name.
8. **List it** in the root `README.md`, by hand. The game's title has no links to the tools.
9. **One smoke test**, `tests/e2e/<name>-tool.spec.ts`: change something, save, reload, still there, no page
   errors. Put a small example in `tests/fixtures/content/<kind>/`. `character-tool.spec.ts` shows it for
   New, and `arena-tool.spec.ts` for a broken file being left alone.

The dev server opens the new page without a restart. The list of pages that `vite.config.ts` makes at startup
is only for the build. So do not restart a server someone is using: that reloads every open page.

## See it work

- `node scripts/screenshot.mjs tools/<name>/ my-tool --wait=3000`, then look at the picture. Take it at
  `--size=1024x768` and `--size=1920x1080` too: the page does not scroll, so check nothing is cut off. If you
  moved shared code or CSS, look at the other tools as well.
- `npm run test:e2e -- <name>-tool` for your test, `npm run typecheck`, and `npm run build`, which is what
  proves the page is part of the built game.
- By hand, on your own servers (see [gotchas.md](gotchas.md)): drag a slider without stopping, change two
  things without saving and switch between them, save with the server stopped, open the page with it
  stopped, and open it with a broken file in the folder, then with the folder empty.
