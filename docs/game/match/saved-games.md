# Saved games

Every match and practice that a person plays is kept, so that "look at game 12, near the end" is enough to see what happened.

## Look at one

```sh
node scripts/game.mjs               # the last one of 20 seconds or more, and it says which it passed over
node scripts/game.mjs 12            # the one that says "Game 12" on the pause card and at the end
node scripts/game.mjs 12 --at=1:23  # ten seconds round a moment: every press, and where everybody was
```

Times count from the start of the match, and the clock she saw is behind them in brackets. Places are as on the screen: "bottom right" is
near the camera at the end where she scores. The story also says how much [quiet help](../ai/teams.md#quiet-help) there was. The totals count shots by place and by how long shoot was held, and list what was used again
and again. To watch it: `/tools/games/?game=12&at=83`, with `at` in seconds.

The last lines say whether the match **still plays out the same**. If it does, it is a real person's match to try a change on. If it does
not, the code has changed since, and everything above it is still true, because it comes from what was written down at the time.

### Try a change on it

**Code:** change it and run the script again. The last lines say from when the match goes differently.

**A setting:** a match is played again **with the settings of its own time**, so an edit in `content/config/` alone changes nothing there. The
script lists each setting that is not as it was, and then says from when the match goes differently with those of now. In a script of your own,
`replay(game, { settings: 'now' })` (`src/game/saved/replay.ts`) uses what `cfg()` gives, also after a `setCfg()`.

From that moment on the presses no longer fit what happens. So it shows that a change matters and where to look, not whether she
would have won. For that, play many matches with `createClumsy()` in `tests/simulation/`.

## What is in a file

`temp/games/game-<number>.json`, not in git, the last 100. Three minutes take about 0.2 MB with keys. A stick is never quite the same
twice: 0.5 MB in a real match, 0.8 at the very worst.

- `start`: the recipe (who, where, rules, luck, who is a person, how good the computer is and in what style, quiet help at the start), how everybody looked, and the settings.
- `parts`, each a few seconds that can be read alone: what each person pressed at every step (under the id of their own player, whomever they play), all events, settings changed in the tuning
  panel with their step, and where everybody and the ball were ten times a second, with the move they were in.

| In `src/game/saved/` | Does |
|---|---|
| `keep_game.ts` | In the game: records, and sends to the server. The only one that `play.ts` knows |
| `recorder.ts`, `commands.ts`, `track.ts`, `settings_kept.ts` | Write a match down short. `runs.ts` is how: `right*40` |
| `saved_game.ts` | What a file looks like, and the checks that the server uses too |
| `playback.ts` | What was written down, turned back into a `MatchState` for any step, ready for `createMatchView()` |
| `replay.ts` | Plays the match again, with the settings of then or of now, and compares |
| `story.ts`, `words.ts` | What happened, as facts and then in words, for the script and the page. "Ruby (played by Ann)" is somebody who had [changed player](../engine/README.md#changing-player), and in the totals it counts for Ann |

`server/games.ts` gives out the numbers and writes the files. A replay of a goal in the game (055) needs only `playback.ts` and the parts
of the match so far. `tools/games/stage.ts` shows how to draw it.

## When it is sent

After 3 seconds, then every 10, after each score, in a pause, at the end and when the page is closed. A sending is small (up to about
40 kB) because it is only what is new, so the browser still lets it out while the page is closing.

## What must stay true

- **It only listens.** A match comes out the same with and without it. A test checks this.
- **Whatever changes how a match goes is in the `Recipe`** (`src/game/start_match.ts`) or in the settings that are kept. Otherwise
  every saved game says that it plays differently now. A new button needs nothing: whatever a command holds is kept. A new settings file that
  `src/simulation/` reads goes in `PLAYED_BY` in `settings_kept.ts`; a test looks for it.
- **She never hears about it.** Without a server, or with a full disk, there is no number and nothing else is different.
- **Only files called exactly `game-<number>.json` are ever deleted.**

## Gotchas

**A match played by a script is not kept.** On purpose, or the owner's games would drown in them (`navigator.webdriver`). Put `keep` in the
address to keep it all the same. The browser tests have a folder of their own, `temp/e2e-games`; read it with
`GAMES_DIR=temp/e2e-games node scripts/game.mjs`.

**A long practice cannot be played again.** It has no end, so only the last 5 minutes are kept, and a match can only be played from its first
step. Its story and the page still work. A match is kept whole, up to 40 minutes.

**The ball cuts a corner on the page.** Places are kept ten times a second. Kicks, bounces on the ground and scores are put in where
they happened, but a ball off a wall may turn round a little before it gets there. The state in a replay has no such trouble.

**Buttons that nobody pressed in a browser test.** A test browser hears a gamepad that somebody is playing with at the same time.
`games-tool.spec.ts` shows how to unplug it.
