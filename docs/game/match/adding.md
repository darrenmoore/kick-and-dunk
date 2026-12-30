# Adding to a match and what is round it

Finish each with `npm run typecheck` and `npx vitest run`, then look at it as in [README.md](README.md#look-at-it).

## A match type

1. Add an entry under `types` in `content/config/match-types.json`, with every field that the others have. Copy the spelling of
   `draw` and `difficulty`: a word that nobody knows stops the match from starting.
2. It must be able to end: minutes, or a target score. 0 means there is none. A test checks this.
3. `playersPerSide` needs a line-up for that number in `formations` in `game.json`, keeper included. A number bigger than any in
   `choices.playersPerSide` goes there too, because the test looks at the line-ups up to the largest. A team with too few saved
   players plays with who it has.
4. Something that does not count can be worth 0 `points`, but read "A goal that is worth nothing" in [gotchas.md](gotchas.md).
5. [Arcade](arcade.md) shows it by itself, with a picture made from what it says, so give it a short `label` and `blurb`. A country of the
   [tour](../campaign/README.md#a-kind-of-match-for-each-country) can name it too. To play it at once, use `/?play&match=<id>`. `scripts/matches.mjs` plays the default too,
   but takes its level and number of players from the command.

## A rule that no type has yet

1. A field on **all** types in `match-types.json`, and on `MatchRules` in `src/simulation/types.ts`.
2. Hand it on in `matchFor()` in `src/simulation/match_type.ts`. If it is a word, refuse the ones you do not know.
3. Follow it in `referee.ts` if it is about time, kick-offs or who wins, and otherwise where it happens in `match.ts`.
4. If it changes what the match is played to, change the words over the clock: `timeLeft()` in `src/game/hud/hud.ts`.
5. Test it in `tests/simulation/rules.test.ts`.

## An ending

Another party, dance, line of words or memory for won, lost or drew: [endings.md](endings.md). A **fourth way for a match to end** is
more. The typecheck asks for the first step as soon as the new name is in `Result`.

1. `src/presentation/graphics/result.ts`: its name in `Result`, and its words and colours in `ENDINGS`. Add a sample too.
2. At least one party and three words with that `ending`. Without a party, `planEnding()` stops with an error.
3. `outcomeOf()` in `src/game/ending/outcome.ts`: when it is this one. Add it to `sampleOutcome()` as well, or `/?ending=` shows
   a win.
4. The sound: `fanfare` in `plan.ts`.
5. The crown and bolts of the card are chosen by name in `result.css`.

## A menu entry

1. The page: a file in `src/game/menus/` with `openThing(menu, { input, onClose })`. `settings/settings.ts` is the plainest.
   `openMenu()` makes its buttons work with mouse, keys and gamepad, with sounds. The way back is `backButton()`. A new page is made with the pieces in [../library/](../library/README.md#pieces-of-menus).
2. `src/game/menus/front_page.ts`: its name in `Way`, a callback in `FrontPage`, and a `button()` in the `more` group. There are five now and six is
   the most, so look first whether it belongs in Settings or Practice. Campaign is chosen when the page opens.
3. `showFrontPage()` in `src/game/main.ts`: open it, and call `showFrontPage(undefined, <its name>)` when it closes, so that the ring is on it again. Something that starts another 3D picture goes
   through `change()`.
4. The pause card has three things to press and gets no more. What somebody may want in a match goes in Settings.
5. Try it with only the arrow keys and Enter, then Escape, and at 1024x768.

## A setting she can change

1. A field in `src/game/settings.ts`, with what it is at first in `game.settings`.
2. A row on one of the pages in `src/game/menus/settings/`: `sound.ts`, `picture.ts` or `playing.ts`. `switchRow()` is on or off, `sliderRow()` how much,
   and `choiceRow()` opens a few choices over the page (`pageWithChoices()`). They stand under each other, because left and right move a slider.
3. Sound and Picture have six rows, and that is the most. A new page is one more line in `PAGES` in `settings.ts`.
4. Everything counts and is remembered at once. Back is the only way out, one step at a time.

## A sound for something that happens

1. If it is not announced yet, make an event: [../engine/adding.md](../engine/adding.md#an-event-with-its-sound).
2. A `case` in `src/game/match_sounds.ts`. If it can be good or bad news, compare the team with `myTeam`. Something that has to be
   heard at a certain time and not after an event, as the beeps of the countdown, goes in `update()`.
3. If there is no sound for it: [../audio/adding.md](../audio/adding.md#a-new-sound).
4. If it is easy to get wrong, test it in `tests/unit/match-sounds.test.ts`, which writes down what is asked for.

## Something on the screen

A graphic: [../library/README.md](../library/README.md#in-a-match). `src/game/hud/` has:

| File | What |
|---|---|
| `hud.ts` | Which event says or shows what, in which size, and what makes way for what |
| `phrases.ts` | The words, from `words` in `content/config/hud.json`. Add one to a list there and it is used |
| `hints.ts` | What each button does now, and keeping that calm enough to read |
| `hints_panel.ts` | Drawing it. Each button has its own fixed place |
| `hype.ts` | The combo and the Hype bar of one team |
| `super_tip.ts` | What to do once the bar is full and its button does nothing yet |
| `pause_card.ts` | What there is when the match is stopped |

"Ready? Press any button!" is `src/game/match_start.ts`, because it also holds the match up.

Hints are drawn for each person who plays, and the Hype bar for each team with one in it. Look at a change with `two=against` too.

- **A match knows only one or two wordings for each thing** (`often`), chosen by its luck, because all of them are painted before it begins and one takes
  about a tenth of a second. The next match has others.
- **The words of a score win.** A trick has its small words only when nothing else is being said, and "Super ready!" waits its turn.
- **A hint has two words**, or it does not fit at 1024x768. A move is yellow, a super gold. To see if a change made them restless, play a real match and look at
  the bottom left: `hints` in `hud.json` says how long something has to be true before it is shown.
