# Mini games: how to build them

Written on 30 December 2026 after reading the code, for whoever builds this. What each game does is in [games.md](games.md). **Check a file named here before
you build on it:** `design` and `catch-and-surprises` were built after this was written and have moved things.

## The idea in short

- **One game is two folders:** its data in `content/minigames/<id>/`, its code in `src/minigames/<id>/`. Delete both and it is gone. Add both and it is in the menu.
- **A frame runs all of them** and knows none by name: countdown, pause, turns, time, winner, best score, menu.
- **A game has two halves,** as the match has: `rules.ts` decides and never draws, `scene.ts` draws and never decides.
- **It does not run on `createMatch()`.** That is one big match with kick-offs, tackles and passes. A game takes the pieces under it: `world.ts`, `ball.ts`, `player.ts`, `aim.ts`, `keeper.ts`.

## Folders

```text
content/minigames/<id>/
  game.json            name, players, arena, camera, scoring, and every number worth tweaking
  picture.webp         its card in the menu, 640 by 360, at most 60 KB
  course.json …        more data if it needs it: the hurdles, the spots, the dance steps

src/minigames/<id>/
  rules.ts             plain TypeScript. Runs in Node
  scene.ts             Three.js
  look.css             only if it needs one

src/minigames/frame/   the part they share
  contract.ts          the types below
  catalogue.ts         finds the games, parses game.json, sorts them
  parse_game.ts        the parser for game.json, with check.ts
  run.ts               countdown, rounds, turns, time, winner. Plain TypeScript, runs in Node
  screen.ts            the page a game is played on: viewport, loop, input, pause, sound
  panels.ts, .css      P1 and P2 at the top, the hint at the bottom
  over.ts              who won, Again and Back
  pick_page.ts         the page with the pictures
  best.ts              best scores

tests/simulation/minigames.test.ts     every game that is there, by itself
tests/simulation/minigames/<id>.test.ts  only what is special in one
```

**Who may import whom.** A test reads the imports and fails if this is broken:

| From | May import |
|---|---|
| `<id>/rules.ts` | `src/core/`, `src/content/`, `src/simulation/`, types from `frame/contract.ts`. No Three.js, no DOM |
| `<id>/scene.ts` | The same, `src/presentation/`, and types from its own `rules.ts` |
| Any game | **Never another game.** Shared code goes to where both can reach it, see "Generic" below |
| `frame/` | **Never a game by name.** Only through the glob |
| The rest of `src/` | Only `main.ts` imports `src/minigames/frame/`, and with `await import()` |

## Finding the games

The same trick as `src/presentation/arena/registry.ts` and `src/game/ending/party.ts`: a folder is a list. The data is read at once, because the menu needs it. The code
comes only when a game is chosen, so that eleven games do not make the title slower.

```ts
const data = import.meta.glob('../../../content/minigames/*/game.json', { eager: true, import: 'default' });
const pictures = import.meta.glob<string>('../../../content/minigames/*/picture.webp', { eager: true, query: '?url', import: 'default' });
const rules = import.meta.glob<Rules>('../*/rules.ts', { import: 'default' });
const scenes = import.meta.glob<SceneMaker>('../*/scene.ts', { import: 'default' });
```

- A game is in the menu when its `game.json` parses, `hidden` is not true, and `rules.ts` and `scene.ts` are there. Otherwise it is left out **with a warning**: use `parseFiles()`
  in `src/content/parse_files.ts`. One broken game never stops the others.
- Three ways to take one out: `"hidden": true` in its JSON to put it away for now, `/?mini=<id>` still opens it; delete its two folders for good; or let the owner pick when they play.
- Nothing else may hold a list of games. Not the menu, a test, `config.ts`, `lookup.ts` or a type.
- `import.meta.glob` is Vite's. It works in the game and in vitest, and **not in a script run by plain Node** (`src/content/moves.ts` says why it lists its files).

**Why not `cfg()`?** `src/content/config.ts` imports every settings file by name, so each game would need a line there, and taking one out would break the typecheck. So a game gets its
own `numbers` handed to it. `cfg()` is still right for what games share with the match, such as gravity, and for the frame's own numbers: `content/config/minigames.json`, added as
`docs/game/content/adding.md` says.

## game.json

```json
{
  "version": 1,
  "id": "penalty-heroes",
  "name": "Penalty Heroes",
  "blurb": "Shoot five, then save five",
  "order": 10,
  "hidden": false,
  "players": { "least": 1, "most": 2 },
  "way": "turns",
  "arena": "sunset-city",
  "scenery": "behind-goal",
  "rounds": 5,
  "seconds": 0,
  "score": { "unit": "goals", "best": "most", "keep": true },
  "hint": "Hold, and let go in the green!",
  "buttons": ["move", "shoot"],
  "camera": {
    "kick": { "position": { "x": -1.5, "y": 2.05, "z": 0.75 }, "target": { "x": 9, "y": 0.95, "z": 0.15 }, "fieldOfView": 42 }
  },
  "numbers": { "ballFromGoal": 6, "aimSpeed": 1.6, "keeperReach": [0.45, 0.55, 0.65, 0.75, 0.85] }
}
```

| Field | Says |
|---|---|
| `id` | The same as the folder. The parser checks it |
| `order` | Place in the menu, in tens. Two alike: by name |
| `players` | `least` 2 puts it on the tab "2 players", 1 on "1 or 2 players" |
| `way` | `turns`, `at-once` or `together`. With `together` there is one score and nobody loses to the other |
| `scenery` | `usual`, or `behind-goal` to look along the pitch. See below |
| `seconds` | 0 for no clock. The frame ends the round when it is up |
| `score.best` | `most` or `least`: a time is better when it is less |
| `buttons` | The actions the game uses, from `controls.json`, for the hint with the right key or button. **At most two besides moving** |
| `camera` | Named places. A scene glides between them, or follows somebody |
| `numbers` | The game's own. The parser only checks that every one is a number or a list of numbers, so the names stay the game's business |

`numbers` in `rules.ts` gets its type from the file: `import type game from '../../../content/minigames/penalty-heroes/game.json'`, then `typeof game.numbers`. A wrong name fails the typecheck, as with `cfg()`.

## The contract

A start, not a law. Change it while building the first two games, and then leave it alone.

```ts
// frame/contract.ts
/** Plain data only: the frame copies it with structuredClone() before every step. */
export interface MiniState { tick: number; over: boolean; score: Record<string, number> }

export interface MiniSetup<Numbers> {
  arena: Arena; seed: number; round: number; numbers: Numbers;
  /** Who is in it, in order. `computer` is for later. */
  people: readonly { id: string; computer?: boolean }[];
  /** With `turns`: whose go it is. */
  turn?: string;
}

export interface MiniRun<State extends MiniState, Event> {
  readonly state: State;
  /** Exactly one step of a sixtieth of a second. The same setup and commands always give the same result. */
  step(commands: Readonly<Record<string, Command>>): Event[];
}

export interface Rules<State extends MiniState = MiniState, Event = unknown, Numbers = unknown> {
  start(setup: MiniSetup<Numbers>): MiniRun<State, Event>;
  /** For the test and later for a computer player: something sensible to press now. */
  tryTo(state: State, person: string, random: Random): Command;
}

export interface MiniScene<State, Event> {
  draw(before: State, now: State, share: number, seconds: number): void;
  onEvent(event: Event, state: State): void;
  dispose(): void;
}
/** `at` has the scene, the camera, the arena, the cast, quality, settings, effects, sound, big words and `colorOf(person)`. */
export type SceneMaker<State, Event> = (at: SceneTools) => MiniScene<State, Event>;
```

- **`Command` is the match's own** (`src/simulation/types.ts`): a direction, and whether each button is held. It is what `input.command(person)` gives, so gamepads, two halves of a keyboard and changed keys
  all work already. A press is "down now and not on the last step", which the rules remember.
- **The frame never draws the game, and a game never does** the countdown, the pause card, the panels at the top or the end.
- **`score` and `over` are all the frame knows** about a game. Everything else in `state` is its own.
- Steps, seed and slow motion as in `src/game/play.ts`: `createStepper()`, `before = structuredClone(state)`, `share`. No `Math.random()`, `Date.now()`, `Math.sin` or `Math.cos` in rules: `src/core/random.ts` and `src/core/trig.ts`.

`tryTo()` is worth its few lines: the test can play every game to its end, difficulty can be measured over a thousand games as in `docs/game/ai/`, and a computer player is nearly there.

## Looking along the pitch: tested, and it works

Scenery is a painted cloth behind the far long side, for a camera at the side. Behind a goal there is nothing. **So turn the scenery, and nothing else.** Goals stay at ±x, and `moveBall()`, `shotVelocity()`, the
keeper and `createPlayerView()` work as they are, with the camera looking along +X.

![The same view in all six arenas](turned.jpg)

This was tried in all six arenas as still pictures, without a moving camera. The working code is `turned()` in [concept/stage.ts](concept/stage.ts):

1. One arena model with the floor and goals: the arena with `scenery: []`, `elements: []` and `hoop.turn: 0`, or the hoop looks away from the kicker. **Give the rules the same changed arena,** because the
   shape that a ball bounces off reads `hoop.turn` too.
2. One with only scenery: `pitch.length` and `pitch.width` swapped with some to spare, and `camera` low and near (`height: 2.6, distance: 6, fieldOfView: 50`), because each piece is hung for the camera it is told about.
3. Take the goals and floor out of the second, turn it by -90°, and add both to the scene.

Do it properly as `createArenaModel(arena, quality, { parts })` or a small `turnedArena()` in `src/presentation/arena/`. The scratch page takes `children[0]` and `[1]` away, which breaks as soon as the order changes.

- Behind the player's own goal and at the sides there is still nothing. Do not turn the camera round in one glide, from behind the kicker to behind the keeper: **cut**, or go through a wipe. For the other view turn the scenery by +90°.
- Straight up, the sky has an edge. Tilt up less, or set a background in the sky's own colour.
- The city in Skyline Court stands on real depth (`diorama()` in `docs/game/arena/gotchas.md`). It looks right from a camera that stands still. Look again when it moves.

## What there is to use

| For | Use | Look out |
|---|---|---|
| People and what they play on | `openPeople()` in `src/game/arcade/people.ts`, `input.setPeople(n)`, `input.command(i)`, `input.handsOf(i)`, `input.seats.missing()` | It asks "how many?" first. A game for two has to skip that. Call `playAlone()` for one, and `setPeople(1)` when it is over |
| Who they look like | `profiles`, and how `src/game/setup.ts` makes a cast from them | Without profiles there must still be two different players |
| Goals, walls, hoops | `createWorld(arena)` in `world.ts` | Read the arena once and give the same one to rules and scene |
| A ball | `newBall()`, `moveBall(ball, world, dt, onHit)` in `ball.ts`. It says when it goes in a goal or hoop | Its size and weight are `cfg('game.ball')` for every ball |
| A shot at a hoop | `hoopVelocity()` in `aim.ts` | |
| When to let go | `bestMoment()` and `timingOf()` in `shot.ts`, and the match's own bar | The same green as in a match, so what she learns here helps there |
| Running and jumping | `newRunner()`, `run()`, `jump()`, `movePlayer()`, `pushApart()` in `player.ts` | |
| A keeper | `dive()`, `keeperReaches()`, `spread()` in `keeper.ts` | `dive()` takes a side to steer to already, but works out the height by itself |
| Drawing people | `createCharacterModel()`, `createAnimator()`. `createPlayerView()` only if the state looks like a match's | The last wants a whole `PlayerState` and knows Hype, moves and names. For most games the first two are simpler |
| Drawing a ball | `createBallView()` in `presentation/match/ball.ts`, `footballPicture()` | |
| Poses | `clips` in `presentation/animation/`: dances, dive, stumble, star jumps, penguin. The library page shows them all | Finish with the look of a clip before making a new one |
| Bursts and confetti | `createEffectPlayer()`, `effects` in `presentation/library/` | |
| Big words | `addGraphic(layer, bigWords)` | Behind the loading picture first, as `showWordsOnce()` in `play.ts` does, or the first ones stutter |
| Sound | `gameAudio().play(id)`, and the ids in `content/audio/` | Check `mute`, and that the browser allows sound: see `training/stage.ts` |
| Pause | `openPauseCard()` | Also pause when the page is hidden or a controller is gone, as `play.ts` does |
| Menus | `questionPage()`, `choiceCard()`, `backButton()`, `answerOnce()`, `openMenu({ turnPage })` in `menus/` | |
| The wipe | `change()` in `main.ts` | Two 3D pictures at once are too much for this computer: take one away first |
| Winning | `createLettering`, the dances and `parties` in `src/game/ending/` | The whole ending is made for a match. Start with a dance and confetti in the same scene |

**The nearest thing to copy from is Practice:** `src/game/training/stage.ts` is a small loop round something that is not a match, and `training.ts` shows how pages follow each other behind the wipe.

## What is missing

Small and generic. Build each when the first game needs it, in the folder where the match can use it as well.

| Piece | Where | First for |
|---|---|---|
| Kick at a spot in the goal, high or low: `atSpot(from, spot, speed)` | `simulation/aim.ts`, beside `atGoal()`, which only does left and right, low | Penalty Heroes |
| A camera at a named place that glides to another, and one that goes along with somebody | `presentation/camera/shots.ts`. `cameraAt()` in `game/ending/scene.ts` does half of it. The director is only for matches | The first one |
| The turned scenery | `presentation/arena/` | Penalty Heroes |
| Which way the stick points for a camera that does not stand at the side: `turned(move, heading)` | `core/input.ts` | Penalty Heroes |
| A ring that shrinks to where and when a ball arrives | `presentation/library/`, from `crossing()` in `keeper.ts` | Saving |
| Something that tips and is held level: `tip(state, lean, dt)` | `simulation/tip.ts` | Balance Battle, then Ball Bump and Wobble Carry |
| Things that are knocked over and get up | `simulation/topple.ts`. Fallen or not, which way, and since when. **No physics engine:** the fall is an animation | Ball Bowling, then the cones of Trick Trail |
| Balls of another size and weight | Give `moveBall()` its settings, with `cfg('game.ball')` when left out | Ball Bowling |
| Tiles that somebody owns | `simulation/tiles.ts`, drawn as one instanced mesh | Colour Floor |
| A step in time with a beat | `simulation/beat.ts` | Copy Coach, Hurdle Dash |

## Generic, but only when it has two users

Agents tend to build the engine for all eleven games first. Don't.

1. The first game that needs something writes it in its own folder.
2. When a second game or the match wants it, it moves to `src/simulation/` or `src/presentation/`, with a test there. Then it takes its numbers as arguments and knows nothing about mini games.
3. The pieces under "What is missing" are the exception: they already have two users, so they go to their place at once.
4. **What the match does may not change.** Saved games play out again from their presses. A new argument has a default that does what it did before, and `npx vitest run saved` stays green.

## What the match gets out of it

None of this comes along by itself. Offer it to the owner when the piece is there.

| Piece | In the match |
|---|---|
| Kick at a spot | Aiming high or low, and a penalty shoot-out for a draw |
| Turned scenery and camera places | Replays from behind the goal, and better close-ups. Today `replay_shot.ts` has to stand beside it |
| The ring where a ball arrives | Meeting a high pass, and heading |
| Things that topple | Cones, bins and signs round the pitch that fall over when they are hit |
| Tiles | The star tiles in [jump-ball-and-stars](../jump-ball-and-stars/README.md) |
| Balls of another size | A giant or tiny ball as a surprise in [catch-and-surprises](../../done/catch-and-surprises/README.md) |
| Best scores | A record for matches: fastest goal, longest hoop |
| Rounds with a countdown and a winner | Challenges in Practice |

## In the menu

- **Title:** one more button in `src/game/menus/front_page.ts` and `onMiniGames` in `main.ts`, as Practice has. The button is there only if the catalogue has a game to show. The catalogue without the code of the games is small enough to load with the title.
- **Address:** `?mini` opens the page and `?mini=<id>` a game, at the bottom of `main.ts` with the others. With `&people=2` two play, for tests and pictures.
- **Page:** six cards at most, two rows of three. The tab is worked out from `players.least`. A tab with nothing in it is not there, and more than six go on a second page.
- **After a game:** Again (yellow) and Back, which goes to the page with the ring on the game she played.
- Rules for all of it are in `docs/game/style/`. Add both pages to `tests/e2e/buttons.spec.ts`.

## Best scores

For each person and game: `{ "penalty-heroes": { "best": 4 } }`. What is kept for a profile is in parts, and copied to the server: `PARTS` in `src/game/profiles/person.ts`, then `stores.ts` and `together.ts`. Read
`docs/game/profiles/` first, because two computers have to agree: the better one wins, by `score.best`. `src/game/training/kept.ts` is the example to follow.

**A score of a game that is not there any more is kept and not shown.** Then nothing breaks when a game is taken out, and it is back when the game is.

## Tests

`tests/simulation/minigames.test.ts` goes through the catalogue, so a new game is tested without a new line. For each one:

- `game.json` parses, the id is the folder's name, the arena is there, and `picture.webp` exists
- played by `tryTo()` with three seeds, it is over within a sensible time and has a score for everybody
- the same seed and presses twice give the same state, and `structuredClone(state)` works
- pressing nothing at all, and random presses, still come to an end: nobody gets stuck in a game
- the imports follow the table above

And once: an empty catalogue, a broken `game.json` and a hidden game all leave the menu working. Of its own, a game gets a test only for a rule that can go wrong. See the skill `test`.

One browser test plays the first game from `/?mini` to Again, with a pretended gamepad. Not one for each game.

## Traps

- **Up on the stick is into the picture,** which is +X behind a kicker and not -Z as in a match. Turn it in the scene's `heading`, not in each game.
- **A person's colour and side:** person 1 is always on the left of the picture and blue, person 2 on the right and pink. `colorOfPerson(i)` has the colours of the match.
- **`tests` and tools fail with "document is not defined"** when a rules file reaches something from `presentation/`. That is what the import test is for.
- **The first match after loading stutters** unless `viewport.prepare()` was awaited behind the wipe, with everything in the scene that will ever be shown.
- **Free what you make:** `disposeAll()` in `presentation/arena/dispose.ts`, and `takeLettersOut()`. A person plays ten games in a row.
- **Tapping fast** hurts hands and favours grown-ups. Tapping in time wins.
- Calm pictures (`isCalm()`): no shaking and no gliding camera.
- A long side view needs scenery as long. For Hurdle Dash and Trick Trail, move the track under the runner before you build a long arena.

## A game in one go

1. Copy the folders of the game most like it. Change `id`, `name`, `order` and `blurb`.
2. `rules.ts` and `tryTo()`, until `npx vitest run minigames` is green. No picture yet.
3. `scene.ts`, with positions, poses and camera from [concept/stage.ts](concept/stage.ts). Look with `node scripts/screenshot.mjs "?mini=<id>&mute" <name>`.
4. Play it at `/?mini=<id>`. Numbers in `game.json` until it is fun. A round of about a minute, and nobody waits longer than ten seconds.
5. A picture for the menu: the scene without panels, 640 by 360.
6. Words, sounds and effects last.
