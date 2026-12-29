# Gotchas: tool pages

## Trying things without touching real files

**Any click on Save at port 5280 changes the owner's content**, including `--click` in
`scripts/screenshot.mjs`. To try saving, copy `content/` to a folder of your own in `temp/` and start your
own pair of servers from Git Bash, each in the background, on two ports nobody has
(`netstat -ano | grep LISTEN`):

```sh
PORT=<server port> CONTENT_DIR=temp/<your folder> npx tsx server/index.ts
APP_PORT=<app port> PORT=<server port> npx vite --bypass-lock
```

- Check that both started before saving anything. If a port is taken they stop with an error, but the
  address still answers: it is another agent's page, and Save would write that agent's files.
- `screenshot.mjs` takes a full address, such as `http://localhost:<app port>/tools/arena/`.
- Only the server uses the copy. Settings, and anything read through `*_files.ts`, still come from the real
  `content/`.
- Vite allows one dev server per project unless given `--bypass-lock`.
- Stop both afterwards, and only those two.

## Saving and drafts

**"Changed somewhere else" when saving.** The file was edited by hand, or in another tab, after the page read
it. There is no mixing the two: "Keep mine" replaces the whole file, "Use the other one" drops what is on
screen. After editing a saved file by hand, refresh any tool that has it open.

**"That did not save… try again" for something that can never save.** The save bar cannot tell a refused draft
from a missing server. Return a `problem` from `situation` for everything the parse function refuses.

**The same thing appears twice after "Try again".** It was started with the server off, then saved, then
loaded as well. `load` in `tools/character/main.ts` leaves out loaded files that a kept entry already has.

**"Not saved yet" when nothing looks different.** `same` compares JSON text, so the order of fields and lists
counts. Change a draft by spreading the old one, not by writing out a new object.

**There is no delete.** The server has no route for it, so a page can only bin what was never saved. To remove
a saved thing, delete its file.

## Reloads

**A page reloads by itself.** Any change to code it uses under `src/` or `tools/`, or to `content/config/`,
reloads it. Unsaved work then depends on her answer to one "leave page?" question, so do not edit those while
someone is using a tool. A tool that saves settings would do it to every page, itself included: see
[../content/gotchas.md](../content/gotchas.md).

**Every page reloads when you copy or delete a whole project inside `temp/`.** Vite does that for any file
called `tsconfig.json` in the repo, however deep. Copy only the folders you need, or wait until nobody is
using a tool.

**Saving no longer reloads the game.** On purpose: `quietSaves` in `vite.config.ts` stops it, and a refresh shows
the save. Do not swap it for `server.watch.ignored`: Vite then never notices a save, and serves the old file
even after a refresh.

## The view and the panel

**Dragging a slider stutters.** Building a whole arena takes far longer than a frame, and a slider asks many
times a second. Rebuild in the frame callback, so once a frame at most, and leave slow parts until the slider
rests: `rebuild` in `tools/arena/stage.ts`.

**A slider lets go in the middle of a drag, or typing loses its place.** The control was replaced while in use.
Redraw part of a panel only when its rows change, as `show` in `tools/arena/piece_list.ts` does, and give the
new rows a new `createControls()`, because old ones are never removed from the first.

**The canvas is blank or will not shrink.** `createViewport` fills its container, so CSS must give the
container a size. If the size is right, the camera is probably still at the origin, inside the model.

**Little pictures come out empty.** Call `toDataURL()` straight after `render()`, before the browser clears the
canvas. Share one renderer between them, as `src/presentation/characters/portrait.ts` does: browsers limit how many there
may be.

## Browsers and tests

**You get the title page instead of your tool.** Vite answers any unknown address with the home page and no
error. Check the spelling and the slash at the end: `/tools/arena/`, not `/tools/arena`.

**The screenshot is half loaded.** The script waits only a moment. Add `--wait=3000`.

**A browser test fails once, then passes.** It uses its own ports but the same source files, so an edit during
the run reloads its page. Run it again with nothing changing; if it still comes and goes, it is a bug.

**A browser test cannot find a player or arena.** The tests see only `tests/fixtures/content/`, copied to
`temp/e2e-content` at the start of a run. All tests in a run share the copy, so give what you save a name of
its own. `old-park.json` there is broken on purpose, to check that the arena tool copes. Do not repair it.

**Undo does nothing in a test, nor Copy in the arena tool.** They use `confirm` and `prompt`, which Playwright
dismisses unless the test handles them: `page.on('dialog', …)`.
