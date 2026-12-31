# Surprises

Something that happens in the middle of a match and that nobody asked for. Most of them end in a full Hype bar for somebody, the present makes somebody fast, and none
changes what a goal or a hoop counts.

| Surprise | When | What happens |
|---|---|---|
| Star | About half-way | Lands near the middle, a little nearer the team that is behind. Whoever runs to it has a full bar |
| Present | The match drags: `state.dragging` is 1, see below | Thrown in from beside the pitch. Whoever runs to it is faster for `quickSeconds`, without a press and without getting tired |
| Golden hoops | No score for `quietSeconds`, and everybody but the keepers in the middle | The first hoop fills the bar of that team. A goal does not end it |
| Last-chance rocket | The last seconds, one score behind or less, and by luck | The team that is behind has a full bar |

## Where things are

| | |
|---|---|
| `src/simulation/surprises/index.ts` | The list. One file each beside it |
| `rule.ts` | What one is made of: when it `fits`, its `place`, whether it `mayBegin`, and who has `taken` it |
| `play.ts` | Which come in this match, one at a time, the warning, and the end. Called at the end of every step |
| `content/config/surprises.json` | Numbers, words and sounds. `looks` and `sounds` are only for the eye and the ear, and not kept with a saved game |
| `src/presentation/match/surprises.ts` | Draws them. The name in `shows` picks the drawing |
| `outfield.ts`, `tricks.ts` in the AI | They run to a place after `prizeSeconds`, throw at golden hoops, and use a super at once when time is nearly up |

`state.surprise` is what there is now, and the event `surprise` says `coming`, `here`, `taken` or `gone`.

## Does the match drag?

`src/simulation/dragging.ts` keeps `state.dragging`, from 0 to 1. It climbs while the ball is in play and is full after `game.dragging.seconds`. A shot or throw
near where they score, a save, a near miss, a move or a tackle that wins the ball pulls it down (`falls`), and a score or a new half sets it to 0. It is the same for both
teams. Practice has none. `?debug` shows it.

| From | What | Where |
|---|---|---|
| about 0.5 | The crowd claps slowly, and the music opens up a little | `feel.crowd.comeOn` in `excitement.json` |
| 0.7 | The computer's players, on both teams, shoot from further out, do not hesitate and stand further up. They try more and are no better | `ai.play.bold` |
| 1 | The present | `surprises.present` |

It is not the number for how exciting it is, which is for show and on her side: [../excitement/](../excitement/README.md). In 33 saved matches it got to 1 in 9. With 20 seconds
instead of 12 it was 2. Being bold took a third off the time over 0.7, and left who wins as it was.

## Rules

- **One at a time, two in a match at most,** and the rocket on top. Some matches have none. How many is drawn at the start, from luck of its own.
  The present (`whenNeeded`) also comes in a match that was to have none or has had its one, but two stay the most.
- **Never the same one in two matches running.** The game gives the last ones as `surprises.last` in the setup, so they are in the recipe of a saved game.
- **She sees it coming:** words, and a light where it has a place. It begins only in play, never just after a whistle or during a super, and never on the ball.
- **What fills the bar is only for teams with a super.** Without one there is nothing to fill, as at the start of the Campaign. For the star and the hoops both teams need one.
- **Left out of the setup, there are none.** So practice, lessons, old saved games and most tests are as they were. In Settings, Playing, they can be
  switched off, and `?surprises=none` does it for one match.

## Add one

1. A file in `src/simulation/surprises/` and a line in `index.ts`. Its luck comes from `look.random()`.
2. Its numbers and its entry in `looks` in `surprises.json`. A new shape is one function in `SHAPES`, or `shows: null`.
3. A test in `tests/simulation/surprises.test.ts`: when it comes, when not, and who gets what.
4. `npx tsx scripts/matches.mjs 40 medium --style=quick` says how often each one came and who had it. The clumsy child in it does not know of them.

At five a side the golden hoops hardly ever come, because somebody is nearly always near a hoop.
