# The game engine

A match is a small machine with no screen: each step takes commands in, changes the state and gives back events.
Input makes the commands. Drawing, sound and the score on the screen only read the state and listen to the
events. `src/simulation/types.ts` is the agreement between them all. Read it first.

- [adding.md](adding.md): add a button, an element's rules, an event with its sound, something to hit, a slider,
  a player action.
- [testing.md](testing.md): test and measure it in Node, play it with scripted keys, the address settings.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

How players look and move is in [../character/](../character/README.md), the pitch in
[../arena/](../arena/README.md). Why the first three buttons do what they do is under Decisions in the README of
`020-game-engine`, in `docs/build/`.

## One step, from command to event

`step()` in `src/simulation/match.ts` does this, always in this order:

1. **Each player, one after the other:** finish the last action, use the buttons, go on with a move, run and slide along
   walls, land. Buttons come before moving, so that a press is answered in the same step.
2. **Bodies apart:** players push each other aside, tackles reach or do not, and loose balls knock each other away. Tackles
   come after everybody's buttons, so that a shot in the same step always gets away.
3. **Boosts:** whoever has just got onto a pad gets its push. After moving, because that is how they got there,
   and before the balls, so that a ball uses its push at once.
4. **Each ball:** a held one is pulled towards its player, which is why players go first. Then it moves and
   bounces, scores, may count as a near miss, and is put back if it is lost. After a score it waits: for the kick-off in a
   match, for a moment in practice.
5. **Gathering:** the nearest player in reach takes a loose ball. Last, so that it goes by where everything has
   ended up. The dribble or charge starts on the next step. The one exception is a press just before the ball
   arrives: that takes it in part 1 and is used at once. Keepers by their own goal go first, with their hands.
6. **The referee:** the clock, whistles, and whether it is over. So late that a score on the final step counts.
7. **What each button would do now,** `player.can`, for moves. Last, so that it fits what is drawn.

During a kick-off only parts 6 and 7 happen, and nobody can move.

Events come out in the order they happened. `step()` gives a new list each time.

## How it fits together

`src/game/setup.ts` decides who plays whom, where and by what rules. `src/game/play.ts` connects everything, once for
each picture:

1. The clock (`src/core/clock.ts`) says how many whole steps are due. It may be none, or several.
2. For each one: copy the state, ask the input for one command and the computer for the others, step, and hand every
   event to the sounds, the HUD, the camera nudge, the show and the arena.
3. Draw between the copy and the state now, by the share of a step left over. So movement is smooth on any
   screen, and the picture is up to one step behind.

**Input** (`src/game/input/`) notices a key the moment it changes, and keeps a quick tap until a step has had it.
Which key means what is worked out there, so the simulation sees only `pass`, `shoot`, `special` and `run`, as held down
or not. It works out for itself what is a new press.

**Drawing** (`src/presentation/match/`) chooses the clip from the player's `action`, `actionTime` and speed. It
cannot hold anything up: when a clip ends changes nothing in the match.

## Files to open

In `src/simulation/`:

| For | Open |
|---|---|
| What each button does, who has the ball, the order of a step | `match.ts` |
| Running, running faster and its energy, jumping, sliding along walls | `player.ts` |
| Bouncing, dribbling, whether it is in | `ball.ts` |
| Points and near misses | `scoring.ts` |
| Where shots and throws go, who a pass is for | `aim.ts` |
| The bar: the best moment, and held too long | `shot.ts` |
| A shot too hard to stop with the feet, and who it bowls over | `too_hard.ts` |
| Whether a ball comes back off a wall | `pass.ts` |
| Everything there is to bump into | `world.ts`, made from `arena_shape.ts` and `elements/` |
| Pads that push | `boost.ts` |
| Lunging, and who can be tackled | `tackle.ts` |
| What keepers reach, dives, arms and legs out, between the legs, knocking a shot away | `keeper.ts` |
| Moves: a flick, a header, a dunk, combos and Hype | `moves/`, see [Moves](#moves) |
| Where a loose ball will be, and where to meet it | `foresee.ts` |
| Kick-offs, halves, golden goal, the end | `referee.ts`. What time waits for: `shotOnItsWay()` in `match.ts` |
| What a match type means for a match | `match_type.ts` |
| Quiet help for somebody who is losing | `assist.ts`, see [../ai/teams.md](../ai/teams.md#quiet-help) |
| The computer's players | `ai/`, see [../ai/](../ai/README.md) |

In `src/`: `core/input.ts` (keys to commands), `game/play.ts`, `game/hud/`, `game/tuning/`,
`game/match_sounds.ts` and `presentation/match/`. The numbers are in `content/config/game.json`: `player`, `ball`,
`aim` and `elements` for play, `cues` for looks, `tuning` for the sliders.

How strong everything looks (quality, shaking, fireworks, a calmer picture) is in `game/settings.ts`, remembered on
each computer like the volumes. Ask it with `settings.get()` where it is used, because she can change it in the middle
of a match, and not the browser: `calm` starts from what the computer asks for, and she may have chosen otherwise.

## Moves

What a move is made of, combos and Hype, and how to add one: [../moves/](../moves/README.md). This is what the rest of the match has to know.

A move is a file in `content/moves/` and two words in it: `moment`, when it can be done and with which button (`moves/moments.ts`), and
`does`, the rule that does it (a file in `moves/`, listed in `moves/index.ts`). Rules have no numbers of their own: those are in the move's file, or
in `content/config/tricks.json` when all moves share them.

- `MatchSetup.moves` says which moves a team has. Left out, there are none, no Hype either, and a match goes as if they had never been made.
- `offers()` in `moves/play.ts` is asked both by the button and by `player.can`. So a hint made from `can` cannot promise something else.
  Whatever would make a move impossible belongs in its moment, never in its rule.
- While `player.move` is there, `action` is `move`. `through` goes from 0 to 1 until it happens and from 1 to 2 after that. With the ball any other
  button ends the rest of it, and nothing lasts longer than `tricks.longestSeconds`.
- A move sends the ball like a button does, with the usual `kick`, `throw` or `pass` and its id in `move`. `lastTouch` goes along, or a header would
  not be hers.
- `countMove()` in `moves/hype.ts` is the only place where Hype goes up. Supers empty it and never count for it.
- Whoever runs or jumps into a high ball without a press knocks it on (`moves/knock.ts`, event `knock`). Not one that a friend has just thrown to them.
- A dunk can be knocked out by a keeper of that goal who is up in the air by the hoop (`isKnockedOut()`). Not a super.
- `arrange()` in `moves/scenes.ts` puts her, the ball and somebody else where a moment fits, and says what to press. For tests, the
  tool and learning. It needs a match that has not taken a step yet.

## What must stay true

- **The same setup and commands give the same match**, in Node and in every browser. So `src/simulation/` uses
  no time, no `Math.random()`, and only the sines and arctangents in `src/core/trig.ts`.
- **The state is plain data.** It is copied every step. What only the simulation needs to remember goes on
  `Runner` or `Ball`, not in the state.
- **A keeper is only a keeper by their own goal** (`guarding()` in `match.ts`): an end their team does not attack. Anywhere
  else, and in practice, they are like anybody.
- **Without `rules` in the setup there is no clock**, no kick-off and no end, and `state.clock` is null. Z then jumps if there
  is nobody to tackle.
- **Pass never throws the ball away.** `planPass()` in `match.ts` decides: a teammate that way, or else a wall that sends it back
  to her, or else she keeps it with a little touch. Only a keeper by their own goal kicks it long. The button hints ask the
  same function, through `match.passNow()`, so they cannot promise something else.
- **How a shot was let go is in the `kick` event** as `timing`: `perfect` in the green stripe, `wild` past it, or nothing. Drawing and
  sound go by that and work nothing out again. The stripe on the bar asks `bestMoment()`, the same function the shot does. No shot goes
  to the same place twice: `game.shot.off` is how many metres it may miss by, thrown with the seed of the match.
- **Every way to score has a price.** Each of these was once a sure goal or a dead end, and `tests/simulation/fair-chances.test.ts` watches them.
  Holding shoot slows her down and she cannot run (`game.shot.windUp`), but a quick tap does not. A shot is less exact the further round from
  the goal she faces (`off.sharp`), and when the stick moved in the last moment before letting go (`off.swung`). A throw is less sure from
  further off than `aim.sureDistance`, and with somebody close by (`aim.crowded`). A keeper takes the ball out of hands as well as off feet.
- **A tap far from any goal keeps the ball** (`shot.tap.within`), so a child who mashes shoot runs with it instead of giving it away.
- **A shot from `shot.bowlsOver.from` metres a second or harder bowls an opponent over** and goes on, up in the air if it was wild. Nobody can take it
  with a press either. Keepers by their own goal still save it.
- **A keeper's mistake is an event too**, `fooled`, right after the goal it led to, and says how: `wrong-way`, `early` or `legs`. A dive
  is a mistake because of where the ball turned out to go, so a person in goal can make one as well.
- **Running faster is a treat, never a punishment.** The button is held. Everybody has their own `energy` in the state, so it
  works for two people. When it is empty she runs as usual, and it starts again only when it is full or the button has been let go, or she
  would stutter. A keeper cannot do it by their own goal, or hardly anything would go in. The numbers are `game.sprint` and
  `player.sprintSpeed`. A boost pad makes her faster than that by itself, and the two never multiply.
- **Every score happens once, and every ball comes back.** A ball that is in is not `live` until it is put back.
  One that stops where nobody can reach it is put back too.
- **A held ball is pulled, never placed.** So a wall stops it even when she runs along the other side.
- **Nothing moves far in one go.** A ball is moved in parts of at most half its radius, however fast it is, which
  is what stops it going through thin things.
- **Which end is whose comes from `attacks`** in the setup. Practice gives one team both ends, so "their goal" and
  "the left goal" are not the same question.

## Do

- Give people, the computer and tests the same way in: a `Command`. Anything the computer could do that a person
  cannot would be unfair.
- Read a setting with `cfg()` inside the function that uses it, or its slider does nothing until the next game.
- Use the `dt` you are given for whatever moves or runs out, and keep timers in seconds.

## Do not

- Do not write to the state from drawing, sound or a tool. The match would play differently with the screen
  on. Only tests do, to set up a moment.
- Do not make the simulation wait for a clip, sound or effect. It has none of them in Node. Use a length in
  `game.player.actionSeconds`.
- Do not test for an arena, element or team by its id. Put the difference in its file or its rules, or the next one
  needs code as well.
- Do not lock her out for long after a move, because it feels broken. A press a moment too soon is kept and used as
  soon as it can be: `early` in `player.ts`.
