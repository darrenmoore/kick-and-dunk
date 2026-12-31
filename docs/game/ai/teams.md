# A team is a few numbers, and quiet help

How good another team is, what it likes to do, and the help somebody gets who keeps losing. How a bot thinks with it is in
[README.md](README.md).

## Nine numbers

Each from 0 to 1, two decimals. All of it is in `content/config/difficulty.json`:

| How good | 0 to 1 | What they like | 0 to 1 |
|---|---|---|---|
| `reactions` | notices late, to at once | `chasing` | waits in their own half, to always after the ball |
| `aim` | often misses, to the corners | `passing` | runs with it, to off the wall, back to the keeper, early to a friend |
| `keeper` | often guesses wrong, to reads the shot | `hoops` | goes for goals, to goes for hoops, and from further away |
| `memory` | falls for the same shot, to seen that before | `tricks` | plain, to swerves and shows off |
| | | `running` | hardly runs, to runs well |

- `levels`: easy, medium and hard, each all nine.
- `styles`: what a team likes, laid over any level. Nothing in a style makes a team better on purpose, but see the gotchas.
- `quick`: the styles a quick match chooses from, by its luck and never the same twice in a row.
- `means`: what 0 (`none`) and 1 (`full`) of each number are in real settings. Everything between is worked out on a straight line, in
  `skillOf()` in `src/simulation/ai/numbers.ts`. A chance may go below 0 at `none`: then a low number means never.

What a low `aim` does: aims at the middle where the keeper is (`misjudges`), taps in a hurry as soon as somebody is near (`hurries`), and holds
on until the bar shakes (`holdsOn`). A high one waits for the green stripe even with somebody next to it, and that shot bowls people over.

A bot reads `mind.skill.<number>.<setting>`, such as `mind.skill.aim.error`. There is no speed in it, and there never will be.

| Style | What it is like |
|---|---|
| `thailand` | Lets her come, waits in their own half, juggles, and throws when it has the ball. Goes over for a moment when she stays away too long |
| `japan` | Off the wall and back to the keeper, quick, always there, hardly a trick |
| `usa` | Flicks it up and throws, now and then from very far |
| `brazil` | Swerves to and fro, shows off, shoots, tackles a lot |
| `final` | A bit of everything |

They are named after the countries of the campaign (065), but they are only sets of numbers.

What a style is like for her is in `says`, a few words under the name of the arena in the look round before the kick-off. The typecheck asks for one
for every style.

The tricks they do, how often, and how long they show it before, are in the same numbers: [README.md](README.md#the-moves-they-do).

## Make another team

1. Add a set to `styles`, and a few words to `says`. It appears in `--style=`, in the address, and in the tuning panel. No code.
2. Put it in `quick` if a quick match may have it. A country of the campaign gives its style to `createBots()` through
   `computer: { difficulty, style, seed }` in the recipe (`src/game/start_match.ts`).
3. `npx tsx scripts/matches.mjs 40 medium --style=<id>`. The line "the first red player" says what it does. It should differ from the others
   in at least two of those numbers, and win about as often: a team that nobody can beat on medium is no style.
4. Look at it: `/?play&mute&debug&seed=1&style=<id>`.

## Add a setting, or a tenth number

A setting that a number decides: add it under that number in `means`, read it as `mind.skill.<number>.<setting>`. The types follow.
A tenth number: also in every level, in `skillOf()`, and a slider in `tuning`. Then measure all levels again.

## Quiet help

From 0 to 1 for each person, in `MatchSetup.assist` at the start and in `state.help` during the match. `state.sharper` is the other
side of it: how much sharper the other team is than its level, for somebody who always wins.

| When | What happens | Settings in `difficulty.assist` | Code |
|---|---|---|---|
| After a match | A lost one: 0.15 more. A won one: 0.05 less. Won by 5 or more twice in a row: the others get sharper each time | `after`, `most` | `src/game/assist/between.ts` |
| At a kick-off | Well behind: up to 0.25 more. Well ahead: up to 0.25 less, and the others up to 0.5 sharper. A small step each time, never more than 0.1 | `behind`, `ahead`, `step` | `src/simulation/assist.ts` |
| All the time | Straighter shots a little nearer the post, a longer reach for a loose ball, energy back faster, a wider green stripe, a better keeper behind her. The others notice later, pass less, and their keeper is worse | `gives`, `takes`, `sharpens` | `gives()` in the same file, `behind()` and `against()` in `ai/numbers.ts` |

- **It is one scale.** Whoever still gets help never has sharper others, and after a lost match the others first go back to how they were
  before help begins. With both at once a child who won now and then was held back on easy.
- **Leaving a match while 3 or more behind counts as losing it.** Leaving at any other time counts as nothing.
- **None at all** in practice, and when people play on both teams.
- **She never hears of it.** No word, no sound, nothing on the screen. The owner sees it in the tuning panel (`?debug`), in
  `node scripts/game.mjs`, and can turn it down there with "How much it does".
- `/?play&assist=0.6` gives that much for the whole match and remembers nothing. `assist=0` is off: use it for every check of something else.

**Where it is remembered:** `src/game/assist/kept.ts`, in this browser, for each opponent: `red easy`, so another difficulty is another
opponent. It is the only file that knows where. The campaign (065) gives `against()` and `keep()` the name of a country; a memory for each
person (085) gives `createMemory()` another store.

```sh
npx tsx scripts/assist.mjs medium 40
```

plays the same matches after 0, 1, 2, 3 and 5 lost ones, and then ten in a row by somebody who is remembered.

Measured on medium with the clumsy script, 80 matches each: 51% won without help, 70% after three lost ones, 88% after five. Ten in a row on easy, remembered
as in the game: three in four won, hardly any help, and about 11 to 8. Numbers move by 5 in 100 from one lot of luck to the next.

## People made of code

All are in `tests/simulation/`. None is a real person: when somebody has played, believe them, and change the script.

**`clumsy.ts`** is a guess at an eight-year-old who has just learnt the buttons. All levels are set with her. `--as=masher` is the same child, who
only presses shoot again and again.

**`owner.ts`** plays like the owner did in game 4 (28 December, 29 to 2 on easy). It was built from what `temp/games/game-4.json` holds:

| What he did | How it is copied |
|---|---|
| 56 presses of shoot. Nearly all were taps of 0.09 s, and in the last minute 0.6 to 2 s | A tap 6 times in 10, otherwise 0.57 to 0.83 s, now and then twice that |
| Shot from 3 to 6.5 m, more from the bottom, the stick mostly to the right | Chooses a place there each time, and a direction up to 40 degrees off straight |
| Pressed pass 179 times, every 8 to 12 steps while near somebody with the ball. Won 33 tackles, lost 2 | The same rhythm, from closer than 2.1 m |
| Kept the ball 1 to 3 s, ran 10 times, used the special button 4 times | Runs after a ball that is far off, and flicks it up for a throw once in 8 |

Checked on the game as it was that evening: 12 of 12 won on easy, 24.8 to 2.1 on average, 37 tackles won. `--as=owner` is that. `--as=green` is
the same player who now lets go in the green stripe, because he will have found it by the next match.

Measured with him in the quick styles, help and all:

| | The first match | After some more |
|---|---|---|
| Easy | 13 to 5, always won | 10 to 4, nearly always won |
| Medium | 10 to 4, nearly always won | 8 to 4, five in six won, from about the fourth |
| Hard | 7 to 4 | 7 to 4, four in five won |

So his way of winning still wins, but no longer 29 to 2. What wins it for him are the tackles, more than 30 a match. A team that waits (`thailand`) is the easiest
for him and one that throws (`usa`) the hardest.

## A team that waits comes over now and then

When the ball stays far in the other half, the closest of them goes there after `reactions.comesOverSeconds`, for `ai.play.staysOverSeconds` or until one
tackle, and then waits at home again. In a test with somebody running to and fro in her corner: after about 9 seconds on easy, 6 on medium and 3 on hard. Without it
she could stay there in peace all match. On easy they come close but hardly ever get to a tackle in that time.

## Gotchas

**A style wins far more or less than the others.** On medium the clumsy script won 42% against `thailand`, 45% `japan`, 42% `usa`, 60% `brazil`, of 40 each. Hoops are worth more and a keeper hardly stops them, so `hoops` moves the balance more than
anything else. Before a throw they have to line it up (`aim.lineUpSeconds`), which is when they can be tackled. That is the brake.

**`passing` changes nothing with two a side but the wall and the keeper.** `early` is a pass to a friend who is no keeper, so it needs three a side.

**`kickOffSeconds` seems to do nothing.** It is only for somebody who stands still with the ball at a kick-off. Whoever runs is met as always.

**A number in `means` that changes nothing.** `aim` had no effect on shots for a while, because nearly all of them were hurried taps. Set the number to
0 and then to 1 and play matches, as "a low number for aim" does in `fair-chances.test.ts`.

**It stands still with the ball for ever.** It ran to a place from where it never shoots. Whatever changes where it runs has to let go near the
goal (`isFar` in `flair.ts`). A test leaves each style alone with the ball.

**Matches became three times slower.** `skillOf()` works out about thirty numbers. It is asked every 15 steps, not every step (`bot.ts`), which is
soon enough because help changes at a kick-off. A slider in the tuning panel works after that quarter of a second.

**A team that dodges tackles is worse, not better.** Tried and taken out: it ran away from her and from the goal, and the clumsy script won
34 of 40 on medium.

**The same address gives another match.** Help from earlier matches is remembered. Add `assist=0`.
