# Settings and saved files

`content/` holds two kinds of JSON, and they are treated differently.

| | Settings | Saved things |
|---|---|---|
| Where | `content/config/<file>.json` | `content/<kind>/<id>.json`, such as `characters/`, `arenas/` |
| What | Numbers, colours and lists the game is built from | One player, one arena: made in a tool |
| Read with | `cfg()` or `src/content/lookup.ts` | `savedCharacters()`, `savedArenas()`, or the tool's loader |
| Checked by | The typecheck, but only the fields some code reads | A parser, each time a file is loaded |
| If a value is wrong | Whatever reads it goes wrong | That one file is left out, with a warning |
| If it is not proper JSON | Every page stops | Every page that bundles it stops. Tools carry on |

- [adding.md](adding.md): add a setting, a team, a match type, controls, a field or a kind of saved file.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

What is inside a player or an arena is in [character](../character/README.md) and
[arena](../arena/README.md).

## Reading settings

- The first part of a `cfg()` path is the name in the `createConfigStore({ … })` list in
  `src/content/config.ts`, normally the file name. `match-types.json` is `matchTypes`.
- Lengths are in metres, times in seconds and angles in degrees, except shares such as `game.formations`
  and `characters.proportions`. The simulation counts in seconds too: a step is 1 divided by
  `game.simulation.stepsPerSecond`.
- A path goes through objects and stops at a list: read the whole list, then pick from it.
- When code knows the name from its own type, build the path: `animator.ts` reads
  `` cfg(`animation.seconds.${current}`) `` and the typecheck covers every clip.
- When the id comes from a file or from the player, use `lookup.ts`. An unknown id throws there and names
  itself, instead of becoming `undefined` somewhere later. The `…Ids()` functions are for menus.
- `setCfg()` changes a value in memory only and `resetCfg()` goes back to the files. `setCfg()` refuses another
  type of value but does not check ranges.

## Loading saved things

- **The parser** (`parseCharacter`, `parseArena`) takes `unknown`, throws naming the first bad field, and
  returns a new object holding only the fields it knows. `check.ts` has the shared checks; the limits come
  from settings, so the tool's sliders and the parser agree.
- **The game** reads files bundled by Vite: `character_files.ts`, `arena_files.ts`. That is why it runs
  without the server. `parse_files.ts` leaves out any that do not parse.
- **Tools** go through the server, with `loadEntries` and `saveEntry` in `tools/shared/files.ts` on top of
  `src/content/client.ts`, so they always see what is on disk now. See [tools](../tools/README.md).
- **The server** (`server/content.ts`) lists, reads and writes files, and checks only three things: the
  kind is on its list, the name is lower-case words joined by dashes, and the body is an object. It does
  not know what a good player is.

## Settings waiting for their stage

- `choices.minutesPerHalf` and `choices.playersPerSide` in `match-types.json`: no screen offers them, because the kinds of match cover them. The tests go through
  them. `choices.difficulty` is what [Arcade](../match/arcade.md) shows.

Adding an entry is fine now. Read that stage's README in `docs/build/active/`
before adding or renaming a field, because it may have decided already.

## Files to open

`src/content/config.ts`, `lookup.ts`, `check.ts` and `character.ts` (the simplest full example of a saved
kind), then `server/content.ts` and `tests/unit/config-files.test.ts`.

## What must stay true

- The parser is the only way in and out. Pass its result on, not the raw JSON, when loading and when saving.
- The file name is the id. The first save makes it from the name, and it stays when the name changes.
- Ids are lower-case words joined by dashes. A dot would split a `cfg()` path.
- `src/content/` imports nothing from `src/presentation/`, because the simulation reads it with no screen. So
  a parser cannot know whether a hair style or a scenery piece exists: it checks the spelling rules, and
  presentation or a test does the rest.
- Every entry in a list (teams, match types, presets) has the same fields. The typecheck notices a missing one
  only when some code reads that field, so a gap in something for a later stage passes today and breaks that
  stage.

## Do not

- Do not rename or remove an id without searching `content/` and `tests/fixtures/` for it. Saved files
  point at ids: remove a team and all its players stop loading.
- Do not bring in `*_files.ts` from a tool. It would show what was bundled, not what is on disk.
- Do not loosen the server's kind and name checks. The two become a file path, and those checks are all
  that keeps a request inside `content/`.
