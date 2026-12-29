# Gotchas: settings and saved files

## Changes that do not show up

**Live tuning does nothing.** The value was read once and kept, often as a number copied when something was
built. Read it where it is used. Keeping an object, such as `cfg('game.player')`, is worse: it follows
`setCfg()` on the values inside it but not `resetCfg()`.

**The game from `npm start` shows old settings and old players.** Everything was bundled at
`npm run build`. Its tools do load the current saved files, but with the old settings. Build again.

## Changes that do too much

**Every open page reloads.** Any change in `content/config/` does that, including a save from a page. It is
on purpose, so that edits by hand show at once. Do not edit settings while somebody has unsaved work in a
tool. A page that tunes settings should use `setCfg()` while trying things out and save once at the end,
because its own save reloads it too.

**Saving a setting wiped the rest of the file, or made a second one.** The server replaces the whole file
and uses the file's name, not the `cfg()` name: save all of `cfg('matchTypes')` as `match-types`. It checks
nothing inside, and a bad settings file breaks every page. It also spreads short lists over many lines.

## Files that vanish or lose something

**One saved file stops the whole game.** Only a file that is proper JSON but fails the parser is left out.
A stray comma fails earlier, when Vite bundles it, and takes the page or the build with it. Tools survive
this, because they load files one at a time. After editing by hand, run `npx vitest run config-files`.

**A field disappears when a tool saves.** Parsers return only the fields they list. Add new fields to the
parser as well as the type.

**Arenas vanish after changing a limit.** `within` refuses a number outside the limits, so tighter
`arenas.limits` throw out saved arenas. A player's height, build and head size are pulled into range
instead; shirt number and name length are not. Run `npx vitest run config-files` after changing any limit.

**The tool says a file would not open, but the game shows it.** Its `id` is not its file name. Tools refuse
that, because saving goes to the id and could replace another file. `parseFiles` does not check. Copying a
file by hand is the usual cause: change the `id` too.

## Tests and scripts

**`import.meta.glob is not a function`.** `*_files.ts` need Vite. Vitest has it; a script run with `tsx`
does not. `config.ts`, `lookup.ts` and the parsers work in both.

**A test fails only when another in the same file runs first.** They share one set of settings. After
`setCfg()`, call `resetCfg()` in `afterEach`.
