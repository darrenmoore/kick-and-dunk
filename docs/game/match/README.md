# From the title to playing again

What comes after what: title, match, full time, how it went, and round again. The rules of a match are the engine's
([../engine/](../engine/README.md)), the computer's players have [their own page](../ai/README.md), and so do
[the players on the title](../showcase/README.md).

- [arcade.md](arcade.md): the screen where she chooses who, against whom, where and what kind of match, and where all of that comes from.
- [endings.md](endings.md): the parties, dances and words after a match, and how to add one.
- [adding.md](adding.md): add a match type, a rule, an ending, a menu entry, a sound for something that happens.
- [gotchas.md](gotchas.md): what you see, why, and what to do.
- [saved-games.md](saved-games.md): every match is kept. How to see what somebody did in one, and how that works.

## Who owns what

Each of these decides one thing, and nothing else decides it too:

| What | Where |
|---|---|
| Which screen is on, and changing to another | `src/game/main.ts` |
| What she chose in Arcade, and who she is everywhere | `src/game/arcade/`, see [arcade.md](arcade.md) |
| Who plays whom, where and by what rules | `src/game/setup.ts`, from the match type in `content/config/match-types.json` |
| The clock, kick-offs, golden goal, who has won | `src/simulation/referee.ts` |
| The match on the screen, pausing, and when it is time for the ending | `src/game/play.ts` |
| Where the camera is during a match | `src/game/camera_crew.ts`, see [../camera/](../camera/README.md) |
| A great goal seen once more, while the match waits | `src/game/replay/`, see [../camera/](../camera/README.md#a-replay) |
| Score, words and key hints on top of the picture | `src/game/hud/` |
| Waiting until somebody starts the match | `src/game/match_start.ts`, see [below](#a-match-waits-for-a-press) |
| 3, 2, 1: one answer for the picture and the beeps | `src/game/countdown.ts` |
| What is heard | `src/game/match_sounds.ts` |
| What goes off, and slow motion | `src/presentation/match/show.ts` |
| Close calls, and how exciting it is | `src/game/excitement/`, see [../excitement/](../excitement/README.md) |
| Won, lost or drew for her, and who was there | `src/game/ending/outcome.ts` |
| The end screen, New match and Again | `src/game/ending/ending.ts` |
| The party, the dance, the words and what to remember, and how they are chosen | `src/game/ending/`, see [endings.md](endings.md) |
| Times, cameras, streets and sizes of the parties | `content/config/ending.json` |
| Starting a match, and what it is made from | `src/game/start_match.ts` |
| Quiet help after lost matches, and which style the others play in | `src/game/assist/`, see [../ai/teams.md](../ai/teams.md#quiet-help) |
| Keeping what was played, as a file | `src/game/saved/`, see [saved-games.md](saved-games.md) |

## From one screen to the next

1. `change()` in `main.ts` sweeps the page away, does its work and sweeps it back. Whatever is asked for meanwhile waits its
   turn. Everything 3D is taken away and put up in there, because two such pictures at once are too much for this computer.
2. Arcade opens [its screen](arcade.md), and Play there makes a `Plan` from what she chose, and a match from that. The page is uncovered when `ready` says that everything has been drawn once.
   Nothing in the match moves before that. After Arcade comes a look round the arena (`crew.open()`), for which the match waits two seconds.
   Any button skips it, and a rematch and the Campaign have none. Then [the match waits for a press](#a-match-waits-for-a-press).
3. When the match is over, `play.ts` waits until "Full time!" has been read and calls `onOver` once.
4. The ending is chosen from what happened and from what she saw lately. It builds its players, and only then is it uncovered. The card lands, then the buttons begin to listen.
5. Again throws the whole match away and starts another from the same `Plan` with new luck. New match goes to the screen of Arcade, with everything as it was. Nothing is reset by hand, so
   nothing can be forgotten.

## A match waits for a press

"Ready? Press any button!" The two of them talk for as long as they like, and one of them starts it. Then comes 3, 2, 1, GO! It never starts by itself.

- **Every match with a clock waits,** because `startGame()` does it unless it is told `waits: false`. Only the film of the game says that. Practice and lessons have no
  rules and so no wait. The second half, golden goal and the kick-off after a score go on by themselves.
- **Waiting is no part of the match.** `play.ts` takes no steps, as during the look round and a replay, so a saved game begins with the count.
- **What counts:** any key, any button of any gamepad, or a tap on the picture. **What does not:** a stick or the click inside it, the pause button (also of a
  controller that is nobody's), the two buttons in the corner, and keys that
  are for the computer, such as louder and F11. The button for another view starts the match and changes nothing.
- **The press is used up** (`input.startFresh()`). Held until GO, it is no shot and no pass until it is pressed again. Running does go on: an arrow or Run faster that is still held
  counts, as after a pause.
- **The words come after `listenAfterSeconds`,** counted from the last press, and only then does a press count. She taps away to skip the look round or on Again,
  and one of those would start it.
- **A reminder** after `remindSeconds`, and then every `againSeconds`: the words bounce, with the sound `match-reminder`. In a calmer picture they fade slowly instead. These numbers are
  `start` in `content/config/hud.json`.
- **Pause works while it waits,** and Carry on goes back to waiting. So do a page that is hidden and a controller that is pulled out.

The words are the graphic `ready`, in the place of the countdown. **A script has to press as well:** `pressToStart(page)` in `scripts/press-to-start.mjs`, for browser tests too. There is
no address that skips the wait. `npx playwright test match-start` tries all of this.

## At a score

1. In one step the points are added, `goal` or `hoop` comes out, the scorers begin to celebrate and the phase is `scored`.
   The clock stops, and no other score counts until the next whistle.
2. `play.ts` gives each event to the sounds, the words, the camera, the show and the net, in that order. None of them can hold
   up the match. Slow motion only means that steps are taken less often. Whoever scored does another dance each time
   (`goal_dance.ts`), and now and then there is a picture in the sky.
   The camera goes to whoever scored for her team and is back before the kick-off: [../camera/](../camera/README.md#big-moments).
   Now and then a great one is seen again, just before the next step: [a replay](../camera/README.md#a-replay).
3. After `scoredSeconds`, or the shorter `scoredByOthersSeconds` when the other side scored against her, everybody is back in place with the ball for the other team (`ball-in`), and nobody can move. If it was golden
   goal, the target score or the end of the time, the match or the half is over here instead.
4. After `kickOffSeconds` comes the whistle. Only the longer wait before a half has a count.

These lengths are in `game.match`, in seconds of the match, so a pause holds them up.

**Whose score it was** is told apart everywhere, so that a score of theirs never looks like good news:

| | Her team | The others |
|---|---|---|
| Words (`hud.ts`) | Big and gold: Goal!, or what the move says: Slam jam! | Small and in their colour: Red scores! |
| Picture (`show.ts`) | The whole party, and slow motion | One small burst |
| Camera (`director.ts`) | A close-up of whoever scored | None |
| Sound (`match_sounds.ts`) | A fanfare and cheers | The net, and an oooh |

## At the end

1. When time is up, a shot that is still on its way may finish and counts. Then comes a half, golden goal or the end.
2. The end is two events in one step: `whistle` with `full-time`, then `over` with the winner, or null for a draw. The winners
   celebrate. Everybody can still run about, and nothing counts any more.
3. All along, `story.ts` has written down who scored, how and when. What the ending says comes from there.
4. The fanfare, or the plucky little tune after losing, belongs to the ending and not to `over`, so that the whistle is heard and the wipe cannot
   cut it off. The menu's music follows it.

## Which way to score

She scores on the right. Arrows on the ground (`presentation/match/way.ts`) show it at every kick-off, and when she stands still
with the ball for a moment. Their look is `game.cues.way`.

## Look at it

`/?ending=won`, `lost` or `drew` goes straight to an ending, and `&party=balloons&dance=robot` to [that one](endings.md#look-at-one). For a real one, start and then do nothing in
`/?play&minutes=0.05&difficulty=hard&seed=5`. The other settings for the address are in
[../tests/browser.md](../tests/browser.md#address-settings). `npx playwright test match --workers=1` plays from the title to a
rematch and back.

## What must stay true

- **Only the first choice on the title counts.** The page stays for nearly a second after Arcade or Campaign, and she presses twice. A second
  match would start on top of the first. On the tour a second press during the sweep means that she is in a hurry
  (`pressed_again.ts`). In Arcade it does nothing, or a press too many would start a match that nobody has set up.
- **Losing is never cruel.** The words are about what went well, and each kind ends with her smiling.
- **An ending has two buttons**: New match, the big yellow one that is chosen already, and Again beside it. After a match of the tour they
  are Next and Again, the other way round after losing, or Learn it! and Later. They do nothing at once, because she is still hammering a button from the match: they
  are off until `listenAfterSeconds`, and a key that is held down does not count.
- **Every match can end.** Without a clock it needs a target score.
- **Code never asks which match type it is.** It reads what the type says, or the next type needs code as well.
