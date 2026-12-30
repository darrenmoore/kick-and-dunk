# Match start

A match waits for somebody to press a button, and then counts down.

**At the end:** the two of them sit and talk on the pitch for as long as they like. One of them presses a button: 3, 2, 1, GO!

**Built on 30 December.** What is left is for the two of them to try it: that is in [`qa-1`](../../active/qa-1/README.md). How it works is in [docs/game/match/](../../../game/match/README.md#a-match-waits-for-a-press).

Read first: `docs/game/match/`, `docs/game/camera/` and the skills `game-feel` and `style`.

## What was wrong

The owner, 30 December: they were talking to their daughter, and the game just started, without time to talk. The countdown is good and stays.

**Why, in the code:** `crew.open()` in `src/game/camera_crew.ts` flies round the arena. The match waits for that (`crew.holds` in `src/game/play.ts`), and the
moment it is over the countdown runs: `firstKickOffSeconds` in `content/config/game.json`.

## How it goes

1. **The camera flies round,** as now. A press skips the flight and does not start the match.
2. **The game waits.** Everybody stands ready and moves a little, the music plays, and it says "Ready? Press any button!"
3. **Somebody presses a button.** That only starts the countdown: nobody shoots or jumps because of it. Moving a stick does not count, nor does the click inside it.
4. **3, 2, 1, GO!** as now, and then the time of the match runs.

- **A reminder** after about 10 seconds: the words bounce, with a soft sound, and again every so often. It never starts by itself.
- **With two people,** either of them can start it.
- **At the start of every match:** Arcade, a rematch and the Campaign. Not at the second half, a golden goal or the kick-off after a score, and not in Practice.

## Steps

"Test" is `npx playwright test match-start`, unless it says another.

- [x] The match waits after the flight, and also where there is no flight. Waiting is not a part of the match: it takes no steps, as with the flight and a
      replay, so saved games and the simulation stay as they are. *Test: still at step 0 after the flight, and in a calmer picture. Rematch: the `match` test. Campaign: the
      `one-keyboard` test. Practice does not wait: the `play` test. A saved game: the `games-tool` test*
- [x] The press is used up: a button that is still held at GO does nothing until it is pressed again. *Test: X held from the start to after GO charges no shot, and pressed
      again it does. Without `startFresh()` it did charge*
- [x] The words, for keys, a gamepad and a tap. They are over nobody's face, also with two people and at 1024 by 768. *Test for each of the three. Pictures at 1280x720,
      1024x768 and 1920x1080 with one and two people, looked at*
- [x] The reminder. Its seconds go in `content/config/`: `start` in `hud.json`. *Test: it bounces, or fades in a calmer picture, and nothing starts. Timed in the game: 10 seconds, and 15 later*
- [x] The pause button still opens the pause card while it waits, and Carry on goes back to waiting. *Test, with Escape, with a gamepad and with one that is nobody's*
- [x] A controller that is pulled out while it waits still says whose it is. *Test*
- [x] Browser tests that play a match press to start first, and so do the scripts that play the real game. *All with `scripts/press-to-start.mjs`. `first-score.mjs` ran. The
      film is told not to wait: its page was tried and runs, but no film was made*
- [x] The page in `docs/game/match/` says how it works

## Decisions

- **The countdown stays** (owner, 30 December).
- **It never starts by itself,** however long nobody does anything.
- **"Any button" for everybody,** keys as well, as on the page where two people join. It is short, and right whatever they hold.
- **The words come 0.7 seconds after the flight,** or after the last press if she is still tapping, and only then does a press count. Quick presses to skip the flight would
  start the match.
- **In a calmer picture the words fade slowly** as a reminder. With the sound off there would be nothing otherwise.
- **No address skips the wait.** Scripts press too, so that a test plays what she plays.
- **The key hints stay on the screen while it waits,** so that they can talk about the buttons.

## Done when

- [x] A test: nothing moves on until a press, the press does nothing in the match, and the count comes after it
- [x] It works with keys only, with a gamepad only, and for the second of two people. *Tests `match-start` and `two-players`*
- [ ] They have talked first, and started it themselves (owner)
