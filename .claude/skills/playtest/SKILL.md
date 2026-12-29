---
name: playtest
description: Run the game or a dev tool in a browser to see a change working, take a screenshot, or set up a play session for the owner and their daughter. Use after any visible change and whenever someone is about to play.
---

# /playtest

## Look at it yourself first

1. Check whether http://localhost:5280 already answers; if not, start `npm run dev` in the background.
   Stop only what you started, and leave no browser or script of yours running afterwards.
2. Open the page you changed: `node scripts/screenshot.mjs tools/character/ my-picture`, with
   `--size=1920x1080` or `--click="<selector>"` when needed. Then look at the picture.
3. Check the console for errors, do the thing you changed, and look at a screenshot. A page that loads
   is not proof that the change works.
4. Put screenshots in `temp/screenshots/` and show them to the owner when the change is visual.

If you could not open a browser, say so. Do not call a visual change done from a passing typecheck.

The game's address takes settings: `/?play&seed=42&mute` skips the front page. The list, and how to play it with
scripted keys, is in `docs/game/engine/testing.md`.

## What somebody played

Every match a person plays is kept, with a number that is on the pause card and at the end. When the owner says something about a
game ("look at my last one", "game 12, near the end"), read it before you answer or change anything:

1. `node scripts/game.mjs [number]` tells the story: each score with the place, the stick, the charge and the keeper, then totals and
   what is used again and again. Without a number it is the last one that was more than a glimpse.
2. `node scripts/game.mjs 12 --at=1:23` shows the ten seconds round one moment.
3. `/tools/games/?game=12&at=83` shows it. Give the owner that link to check that you mean the same moment.

If it says that the match still plays out the same, use it to try your change on. A changed setting needs one more step. That, and how it works, is in `docs/game/match/saved-games.md`.

## Handing it over

Give the owner the link, the controls, and two or three things to try. Ask for one thing at a time.

Ask for the number of the game when something was odd.

## When the daughter plays

Her reactions are the best design input this project has. Suggest the owner:

- lets her start without explaining anything, and notes where she gets stuck;
- watches for what she repeats for fun, and when she looks away;
- asks "what was the best bit?" rather than "did you like it?".

Write what happened, dated, in `docs/build/active/initial/PROGRESS.md` under "Play sessions", as what
she did rather than what we think it means. Fix the biggest frustration before adding anything new.
Try a number in `content/config/` first: many frustrations are only a speed or a timing.
