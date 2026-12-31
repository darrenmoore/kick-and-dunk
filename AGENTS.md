# Kick & Dunk

A 3D browser arcade game mixing football and basketball, built by the owner for their eight-year-old
daughter. It is a family project, and its code and docs are public on GitHub. When fun and polish-for-its-own-sake pull
apart, pick fun; when simple and clever pull apart, pick simple.

**The plan** is the folders in `docs/build/active/` (such as `teams`).
Work on what `PROGRESS.md` says comes next, and read its README before writing code for it. `docs/build/active/qa-1/` lists what is built and
still has to be tried. `docs/build/done/initial/` holds what they are based on:

- The pictures: roughly what the finished game should look like. `game-screen.png` is the main target;
  `PROGRESS.md` says what each of the others is for. Look at the ones for your folder before starting.
  Our tools are far simpler than `config-tools.png`: one view, one short panel, Save.
- `kick-and-dunk-development.md`: the original roadmap, for detail. The numbered folders win over it.
- `PROGRESS.md`: the list of folders, and notes from play sessions.

**How it is built** is in `docs/game/`, one folder per part: `character/`, `arena/`, `tools/`,
`content/`, and more as they are built. Before changing a part, read its folder: it has the steps for
adding things and the gotchas. `docs/game/README.md` says which one you need. When your change makes a
page there wrong, fix the page in the same piece of work.

**Playing on the TV**, with Sunshine, Moonlight and the controller, is in `docs/sunshine/`.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | The game and the server together, at http://localhost:5280 |
| `npm test` | All tests. `npx vitest run <word>` runs the files whose path matches |
| `npx playwright test <word>.spec` | The browser tests of one screen. All of them only at the end of a piece of work: `docs/game/tests/` says what to run when |
| `npm run check <files>` | For every change: types, unit tests and one browser test of the files you changed. `-- --all` for everything |
| `node scripts/screenshot.mjs tools/character/ <name>` | Picture of a page on the running dev server, in `temp/screenshots/`. No leading slash on the path |
| `node scripts/game.mjs 12` | What happened in game 12 that somebody played: who scored, how and from where. The last one without a number |
| `node scripts/passes.mjs 12` | How many passes got to each person in game 12 |
| `node scripts/frames.mjs` | How long a picture of a match takes to draw, in every arena, on High and Low |
| `npm run video` | Makes a trailer from the real game: says what it can do. `docs/game/marketing-video/` |
| `npm run typecheck` | TypeScript, no output files |
| `npm run build` then `npm start` | Built game, served by the server at http://localhost:3280 |
| `npm run skills:sync` | Copy `.agents/skills/` to `.claude/skills/` after editing a skill |

## Layout

One package, one `tsconfig.json`, one Vite app with several pages. A folder is created when the work
that needs it starts, so some of these do not exist yet.

```text
src/
  core/           clock, seeded random, events, input, maths
  simulation/     players, ball, moves, rules, AI, scoring
  presentation/   renderer, camera, animation, effects, audio, HUD
  content/        cfg(), types and loaders for the JSON in content/
  game/           match flow and menus
tools/<name>/     one dev tool per folder, each with its own index.html, at /tools/<name>/
server/           the thin local server
content/config/   settings: game, controls, match-types, teams, characters, animation, arenas, audio, effects, hud, tricks, training, surprises
content/<kind>/   things made in the tools, one JSON file each: characters, arenas, moves…
assets/           models, textures, fonts, audio; served from the site root (assets/audio/x.ogg is /audio/x.ogg)
tests/            unit/ simulation/ e2e/ fixtures/
docs/build/       active/ and done/: one numbered folder per piece of work
docs/game/        how each part works and how to add to it, for agents
docs/research/    other football and basketball games, and what we can take from them. GAMES.md is the list
docs/marketing/   scripts/ what a video shows, written before filming; videos/ the finished ones (docs/game/marketing-video/)
```

## Rules

- **The simulation never knows about the screen.** `src/simulation/` and `src/core/` import nothing
  from Three.js, the DOM or `src/presentation/`. That is what lets a match run in Node for tests and
  AI runs. Drawing reads simulation state and events; it never decides anything.
- **Fixed 60 Hz steps, seeded random.** No `Math.random()`, `Date.now()` or frame time in the
  simulation. Cosmetic randomness (sparks, confetti) uses a separate generator, so graphics quality
  can never change a result.
- **Tools use the real code.** A tool imports the same modules as the game and edits the same JSON.
  Never write a second version of something for a tool.
- **Numbers worth tweaking live in `content/config/`**, never in code. Read them by dotted path:
  `cfg('game.player.runSpeed')`, where the first part is the file. Wrong paths fail the typecheck. Read
  at the point of use, not into a constant at the top of a file, so `setCfg()` can tune it live.
  Things chosen by id go through `src/content/lookup.ts`: `team(id)`, `matchType(id)`,
  `keyboardPreset(id)`. A new settings file is added in `src/content/config.ts`.
- **Extend by adding, not by editing.** Arenas, match types, control presets, teams, hair, extras,
  animations and moves are lists: one new file or one new entry, and every menu and tool shows it. Code
  never tests for a particular id (`if (arena === 'sunset')`); whatever is different goes in the data or
  in the entry.
- **Game code asks for actions, not keys.** It sees `pass` or `shoot`; only the input code knows which
  key or button that was, because players can change them.
- **The server stays thin.** It serves the built game and lets tools load and save `content/` files,
  keeps voices recorded in the sound tool or made in the voices tool in `assets/audio/`, and the matches people played in `temp/games/`.
  No accounts, database or game rules. The game itself must play without it. It listens on localhost
  only, because it writes files into this repo.
- **Nothing from the internet at runtime.** No CDN links, no external services. Note where each
  outside asset came from, and its licence, in `assets/CREDITS.md`.
- **Suitable for an eight-year-old.** Friendly words, no gore, no sudden loud sounds, limited
  flashing. Short readable text over instructions.
- **TypeScript:** no `any`; narrow types instead of casting. Imports of our own files include `.ts`.
- **Comments** explain a trap or a reason the code cannot show, never what was changed.
- Scratch files go in `temp/` (ignored by git), never the repo root.
- **Leave nothing running.** The owner works on this computer at the same time. One test browser at a time, closed in a
  `finally`; no more than two long scripts at once. Before you finish, check that everything you started has gone, and stop
  only that: by its id, never by program name, because other projects run `node` and Chrome too.

## Skills

| When | Skill |
|---|---|
| Seeing, adding, starting, pausing, finishing or checking on a piece of work: `/work`, `/work start 085`, `/work progress` | `work` |
| Moves, controls, camera, effects, sound, anything about how it feels | `game-feel` |
| Any menu, button, card or text on the screen: how it looks, what goes on it | `style` |
| Writing a test, or wondering if one is needed | `test` |
| Seeing a change run in the browser, or setting up a play session | `playtest` |
| Committing | `commit` |
| Something went wrong or took too long, and the next agent should know: `/improve` | `improve` |

Edit skills in `.agents/skills/`, then run `npm run skills:sync`; `.claude/skills/` is a copy. When a
skill is wrong or missing something that cost time, fix it in the same piece of work and say so. Add a
new skill only when the same need has come up more than once.

## Traps

- Ports are 5280 (app) and 3280 (server). 3001 belongs to another project on this machine.
- Tools load and save through the server (`src/content/client.ts`). The game bundles the same files
  (`character_files.ts`, `arena_files.ts`), so refresh the game to see what a tool just saved.
- Any script that opens a browser must launch it with `GRAPHICS_CARD` from `scripts/graphics-card.mjs`.
  Without it, 3D is drawn on the processor and one browser uses about five cores.
- **A watched folder that is deleted and made again can keep a whole core busy for ever** (Windows; `skills:sync` did it all
  day). So scripts update folders in place, and the dev server does not watch `temp/`, `docs/`, `tests/`, `.agents/` or
  `.claude/` (`watch.ignored` in `vite.config.ts`). Keep scratch copies in `temp/`. After editing a script used by a scratch
  page there, load it with a new `?v=2`, or it stays the old one.
- After moving or deleting a folder in `src/`, `content/`, `assets/` or `tools/`, check that the dev server has gone quiet. With
  nobody using it, it should take next to no processor time.
- Do not restart a dev server somebody is using: it reloads every open page. New tool folders open without it.
