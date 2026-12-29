# 028 Saved games

**Finished 2026-12-29.** What only the owner can say is in `../../active/initial/PROGRESS.md`.

Every match is kept, so that the owner can say "look at my last game" and an agent can see exactly what happened.

**At the end:** he plays, says "game 12, near the end", and `node scripts/game.mjs 12` tells the story of it: who scored, from
where, with which button, and what the keeper was doing.

Read first: `docs/game/engine/`, `docs/game/match/`.

## What is kept

A match comes out the same from the same seed and the same presses, so little needs saving: who played, where, the rules, the
seed, all the settings at the time, and what each person pressed. Computer players work themselves out again.

When the code changes, an old game no longer plays out the same. So keep what happened as well: every event with its time, and
where everybody and the ball were ten times a second. That part can always be read.

## Steps

- [x] A recorder in `src/game/`, that hears each step's commands and events and changes nothing
- [x] The server keeps each game as a file in `temp/games/`, numbered 1, 2, 3, and only the last 100. Not in git. Written after every
      score and when a match ends or is left, so that closing the page loses little. With no server, the game simply plays on
- [x] The number, small, on the pause card and the ending: "Game 12"
- [x] `node scripts/game.mjs [number]`, the last one if left out: a short story of the match, each score with the place, the stick, the
      charge, and where the keeper stood. It says whether the game still plays out the same
- [x] A page to watch one again, `/tools/games/`: a list, play, slow, back ten seconds. 055 wants replays of goals, so share the parts
- [x] Matches played by scripts are not kept, and the browser tests have a folder of their own
- [x] `docs/game/match/`, and the `playtest` skill: how to look at what somebody played

## Decisions

- Only what is new is sent, every 10 seconds and after each score, so closing the page loses at most a moment.
- Of practice only the last 5 minutes are kept, because it has no end. Of a match everything, up to 40 minutes.
- Without a number the script passes over games shorter than 20 seconds, and files that cannot be read, and says so.
- A replay uses the settings of its own time, so the script lists those that are different now and plays it with those too.
- The page cannot be reached from the title yet: `/tools/games/` needs a line in `TOOLS` in `src/game/menus/front_page.ts`.

## Done when

- [x] A saved game played again in Node gives the same score and events
- [ ] The owner has told an agent about a moment by its number, and the agent found it (owner)
