# The computer's players

A bot is given the state and answers with a `Command`, the same thing a key press makes. So it can do nothing a person
cannot. It lives in `src/simulation/ai/`, and the rules it plays by (tackles, keepers' hands, kick-offs) are in the engine,
not here: [../engine/](../engine/README.md).

People may change places with a bot in the middle of a match (`changeHands()` in `bot.ts`): whoever is left gets a new bot, which knows nothing of before. See
[Changing player](../engine/README.md#changing-player).

How good a team is, what it likes to do, and the quiet help for somebody who keeps losing: [teams.md](teams.md).

`createBots(setup, { people, difficulty, style, seed })` in `bot.ts` makes one for everybody who is not in `people`. Each step,
`commands(state)` gives what they all press. `notes()` says in a few words what each is trying to do: see [The debug view](#the-debug-view).

## How a bot thinks, each step

1. **Look** (`sight.ts`). It sees everybody else as they were `reactions.reactionSeconds` ago, moved on by how they were running or how
   the ball was flying. Itself it sees as it is. This is the whole of being slow to notice.
2. **Decide** (`outfield.ts` or `goalkeeper.ts`, `team.ts` for playing together, and `flair.ts` for what a team likes: the wall, a pass back, swerving, showing off). The answer is an `Intent`: where to run, which way to aim, which button.
   Anything with luck in it is decided **once**, when the moment begins (getting the ball, a shot coming), and kept.
   Deciding afresh sixty times a second makes even an unlikely mistake certain.
3. **Press** (`bot.ts`). Turns the intent into a stick and buttons, lets go between two presses, and goes round when it has
   run against something for a while.

## Playing as a team

With three or more a side. With two there is only the keeper to pass to, and none of this happens. `team.ts` has the sums, `ai.play.pass` and `ai.play.space` the numbers.

- **Who goes for a loose ball:** whoever gets to it first (`secondsTo()`), not whoever is nearest. Nearest is the one who has just passed it, and the
  one it was meant for used to walk back to its place.
- **Who defends:** the nearest one, and the next one too from close by (`reactions.helpsWithin`, further on hard). Never more, so they do not all chase the ball.
  The rest `cover`: their place in the line-up, moved with the ball (`place()`).
- **Who helps in attack:** the rest `find space`: further up the pitch, near their place, where the ball can reach them (`space()`). Chosen anew about once a second.
- **Who they pass to:** `bestMate()`: somebody free, with nobody who could step in the way (`isWayClear()`), rather up the pitch, and rather a person
  (`pass.person`), because a child who never gets the ball does not want to play. With nobody like that they keep it.
  They still lose about one pass in five: they see the others late, as in everything.
- **They call for it.** While a person has the ball, the one `bestMate()` picks says "Here!" now and then. `src/presentation/match/call.ts`, words and
  times in `game.cues.call`. It is only drawn and changes nothing in the match.

## The debug view

`/?play&debug&match=big-match` opens the tuning panel. Tick **Show what the computer wants**, and over everybody stands the `note` of what they are doing now.
A person has none. Read it like this:

| They do something odd, and the label says | Look at |
|---|---|
| what you expected | how it is done: `steer()` in `bot.ts`, or the reaction time |
| something else | the branches above that one in `outfield.ts`: the first that fits wins |
| two labels in turns, quickly | a choice made afresh every step. Decide it once and keep it |
| `waiting` | the clock: play has not begun |

A trick shows its own note instead (`tricks.ts`). In a script, print `bots.notes()`.

## The numbers

What differs between teams is nine numbers in `content/config/difficulty.json`: [teams.md](teams.md). **Never speed.** A bot that outruns her
feels unfair however badly it plays. It has the same run button and energy as she has. `content/config/ai.json` has what is the same for all:

- `herKeeper`: the level of the keeper on a person's own team, whatever the difficulty of the match. Everybody else in front
  of that keeper has the level of the match. Her keeper counts for as much as the opponent, so this moves the balance more than
  anything else here. It is `hard`, so changing `levels.hard.keeper` changes her keeper on every difficulty.
  `herKeeperSilly` makes that one do fewer silly things than the others: a goal the other way because of her own keeper is no fun.
- `withFriends`: with friends from the computer she needs less help, because they are as good as the others. So her friends aim a little worse (`aim`), her
  keeper is worse (`keeper`), and the others notice sooner, help each other and go after the ball more (`help`). `strength` is how much of all that each level gets. `first` is for one friend, and `next` for each one after that. Two a
  side has no friends, so nothing here changes it.
- `play`: distances and habits. `standingSeconds` is the longest they stay away from somebody standing still with the ball, except at
  a kick-off, where it is `reactions.kickOffSeconds`, to look at the buttons. `rushEverySeconds` is how long the answer to "shall I run?" is kept.

How hard it is to score is mostly decided by the keepers' reach and what they can hold, `game.keeper` in `game.json`, and by what comes next.

When a match drags they are bolder (`play.bold`): [../surprises/](../surprises/README.md#does-the-match-drag).

## How a keeper thinks

`goalkeeper.ts`. A shot gets there about as fast as they can see it, so most of it is decided **before** the shot:

1. **Somebody has the ball.** They stand between the ball and the goal, a little to the side that one faces (`watches`; more from close by).
2. **The bar begins to fill.** They make one guess: where shots from here went in before (`memory`), or what they really see (`reads`), or
   somewhere wrong. They lean that way, and come out the longer it takes (`comesOut`; mostly for show, it decides few shots). Now and then they
   dive for it `early`, or make themselves big (`spreads`) once they are where they want to be.
3. **They see the shot,** late, and later still if somebody stood in the way. They get behind it or dive (`dives`), and sometimes the `wrongWay`
   or with their `legs` open.

Somebody who runs **straight at them** with the ball at their feet makes them panic now and then (`panics`): they throw themselves down before there
is a shot. That is what gives a child who only ever runs at the goal a chance. With the ball in her hands, or if she comes in along the goal line,
nobody panics, and they take the ball off her when it is in reach.

Against somebody who dunks they go to the hoop and jump, sometimes (`blocksDunk`). In the air close to it they knock it out.

They are fooled more easily right after somebody has gone round one of their players, and less by what they have seen before. A shot at the best
moment they simply reach less far for (`game.shot.best.reach`). `memory.ts` keeps the goals and hoops they let in, by place and side; it fades with newer
goals and with time. Somebody who scores from one place to either side in turns is known there as well: then they come out further and
make themselves big more often. After hoops from near one place they jump for the next.
The simulation decides nothing of this. It only knows a dive and arms and legs out, which a person can do too.

## The moves they do

`tricks.ts`. They read their own `player.can`, as she sees her hints, and never a move's id. So a new move is used as soon as it has a file.
Without moves in the setup nothing in it happens.

- **Only on purpose.** A press of pass, special or run that would start a move is taken away, unless they have chosen it. If not, half of
  what they press would turn into tricks. A dunk or a jump shot comes by itself when they throw (`bots: 'never'` in `moments.ts`).
  They hold a throw for the green stripe like a kick, with the same mistakes (`aim.barError`, `aim.holdsOn`), and tap it when somebody is close by.
- **With the ball in the hands** they pass it to a friend by `passing.fromHands`, or put it down again if they were after the goal.
- **One throw of the dice for each chance.** The chance is `tricks.chance` for getting past somebody and for a Wall Run, `chasing.slides` for a sliding tackle and
  `reactions.heads` for a ball in the air (`bots: 'now'`). It has luck of its own, so that a new move changes nothing else they do.
- **Never again and again.** A whole team waits `reactions.trickAgainSeconds` after each trick, and the same one comes back little by little
  (`ai.play.tricks.sameAgainSeconds`).
- **She sees it coming.** For `reactions.tellSeconds` they walk slowly up to her, nearly half a second on easy. That is her moment to tackle.
- **Their super** waits `reactions.superAfterSeconds` after the bar is full, for a moment near enough to the goal (`superFrom`). Until then they do not flick the
  ball up, because that button would be the super. Players on a person's team never use one: she has earned it.
- **How near they throw from** is `tricks.dunks`: that share goes right up to the hoop. It moves the balance more than any trick.
- **On hard they see through a run** (`reactions.readsRuns`): they go to where the other one is going to meet the ball.

**A favourite.** `MatchSetup.favourites` says by player which move somebody likes best. They do it more often and the rest less, look for chances
(`seeks` in `moments.ts`: somebody to get past, a wall, the hoop), and get it when two moves fit one button. `src/game/setup.ts` gives the captain of a country its `move`,
which is what she learns there, and any other captain one of `tricks.favourites` by luck. `likes=dodge` in the address changes it.

## Checking a change

```sh
npx tsx scripts/matches.mjs 100 easy
```

plays whole matches without a screen: who won, scores, shots, saves, tackles, the longest time nobody touched the ball, how
often her keeper's ball gets to her (over 70%; the owner minds this one), and what the first red player did. `--seed=5000` gives other luck,
`--style=quick` the styles of a quick match, `--style=japan` one of them. Without a style they do what their level says.
Blue has `tests/simulation/clumsy.ts`, which plays like a child who has just learnt the buttons. `--as=owner` is somebody
[as good as the owner](teams.md#two-people-made-of-code). `--bots` lets the computer play both sides, `--side=5` changes how many. Quiet help is off
unless `--help` or `--assist=0.4` is there. `--no-moves` plays without moves, `--knows` lets whoever is in blue use the hints, late and only sometimes
(`tests/simulation/knowing.ts`), and `--likes=dodge` gives red a favourite. For each move it says how often it could be done, how often it was, and how many worked or went in. Aim for the clumsy one winning about eight in ten on easy, half on medium and one
in ten on hard, with 5 to 15 scores in a match. Ten matches prove nothing, and forty can still be 28 wins or 35: use 80.

Last measured on 29 December, with `--style=quick` and without help, 80 matches each: easy 84%, medium 48%, hard 14%, about 13, 12 and 11 scores a match.

```sh
npx tsx scripts/shots.mjs easy 16
```

shoots from a grid of places with every stick and every way of holding the button, and prints how often it goes in, the surest ways and how the
rest end. `--running`, `--defender` (one more of them near her) and `--again` (the same shot again and again in one match). Run one
level in each window, all three at once. Wanted for the best stick at the best moment about 80, 65 and 50%, at full power 65, 50 and 35%, and no
way far over 90, 70 and 50%. From 2 m in front the keeper takes the ball off her before a long charge is done; that is meant.

With more than two a side it is `ai.withFriends` that keeps it fair. Its `help` does the most, because it sends the others after the ball: a little too much and
nobody wins on easy. Measured on 29 December with `--style=quick`, 80 matches each, easy, medium and hard: 89, 55 and 18% with three a side, and 85, 56 and 14% with
five. `--set=ai.withFriends.strength.hard=1` tries another number without changing the file.

How many passes go wrong: `node scripts/passes.mjs` for a game that was played. In game 29, before `team.ts`, it was more than half.

The clumsy script is a guess at her, not her. When she has played, believe her, and change the script to match.

## Adding something it does

1. A new branch in `outfield.ts` or `goalkeeper.ts` that returns an `Intent` with its own `note`. The first branch that fits
   wins, so put it where it belongs in that order.
2. If it depends on luck, decide it where the moment begins, as `plan()` does, and use `random` from the mind.
3. A number that differs between teams goes in [`means`](teams.md#add-a-setting-or-a-tenth-number), or in `play` of `ai.json` if it does not.
4. Run the script on every level, before and after.

## Gotchas

**A bot does a move that it had not chosen.** It turned the stick in the same step as it pressed, and `can` was worked out for the old way. So such a press
waits one step (`turnFirst()` in `tricks.ts`).

**A bot with a full bar stands under the hoop.** Flicking the ball up is the super then. `canFlickUp()` makes it go for the goal instead.

**A keeper does not learn.** They see a goal late, and the ball further on than where it went in, so the place has to be worked back to the goal
line (`memory.ts`). From the corner it was off by metres and was thrown away as no goal.

**A keeper freezes far from where they should be.** Making themselves big nearly stops them, so it may only come once they are there.

**The first shot of a try comes out differently.** Eyes begin empty, and see everything at once until they have a past. Let some steps go by.

**Her keeper's throws miss her more often.** She ran faster after the keeper had decided. So the keeper waits a moment while she
does (`play.keeperThrow`), and bots do not rush for a ball that is in the air.

**A bot shuffles to and fro on the spot.** The place it wants moves a little every step. Give the intent `wait: true` if it is a
place to be and not something to reach: near enough then counts as there, and it turns to look at the ball.

**A bot does something silly the instant it can, though the chance is small.** The dice are thrown every step. See above.

**Goals nobody shot.** Look at who touched it last: a keeper throwing it back over their own line looks like a goal by the
other team. The rules now forbid it, and counting "by whom" in the script is how it was found.

**A keeper boots it away although their player is there.** The owner's first complaint. A child runs right up to her keeper to
ask for the ball, so a teammate beside them, or covered, has to count as well (`giveOut()`, and `game.keeper.throwBack` for
how far behind). It is kicked long only when nobody is in front. The throw never goes towards their own goal.

**A bot walks past the ball or turns too late.** That is the reaction time, and right on easy. It is wrong only when the same
happens on hard.

**Two bots answer differently after you added a player.** Each has its own luck, counted from its place in the setup.
