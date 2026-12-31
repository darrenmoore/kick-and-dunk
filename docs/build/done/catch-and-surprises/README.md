# Catching, new moves and surprises

Closed by the owner on 31 December 2026. Everything is built. What only a person can say is in [qa-1](../../active/qa-1/README.md), and the one target that was
not reached, how much hoops bring, stays as it is until somebody minds: see "Done when".

The ball stays in the hands when it is thrown to somebody, two presses in a row do new things, and now and then something happens in the
match that everybody runs for.

**At the end:** her keeper throws, she catches it, passes, gets it straight back and dunks. When nobody has scored for a while the hoops turn to
gold, and a match that looked lost can still have a wild finish.

Read first: `docs/game/engine/`, `moves/`, `ai/`, `excitement/`, `library/` and `match/`, and the skill `game-feel`.

## What is wrong now

The owner, 30 December: they stick to football most of the time. The player should sometimes catch what the goalie throws out. When you pass while
holding it, the other one mostly ends up kicking it. There should be more chances of having the ball in the hand, more moves from pressing
twice or two buttons, and the match should stay entertaining to the end without repeating itself.

Measured on 30 December in the 23 saved matches of a minute or longer, 43 minutes of play:

| What | How much |
|---|---|
| Time in the hands, of the time that players who are not keepers had the ball | 15% |
| Keeper's throws that a teammate caught in the hands | 3 of 287. 221 were taken at the feet, 63 went to the other side |
| Goals and hoops by sixth of the clock, in the ten full matches | 14, 6, 7, 8, 10, 19 (golden goals are in the last) |
| Time that goes on celebrations and kick-offs | 23% |
| Moves people did | 189. Jump shot, sliding tackle and slam dunk were 116 of them, the dodge 7 |

**Why, in the code:** `throwVelocity()` in `aim.ts` aims at the feet. `gather()` in `match.ts` gives the ball to the feet of anybody who has not jumped for it with
Shoot. `tackle()` does the same with a ball that was in somebody's hands. After `player.carrySeconds` it is put down by itself.

## Part 1: hands stay hands

- [x] **A pass from the hands is caught in the hands,** always, so that she can count on it
- [x] **The keeper mixes it.** About half are thrown to the chest and caught. The others are rolled along the ground. It is chosen as the keeper lets go, so
      she can see which one is coming
- [x] **A steal out of the hands stays in the hands**
- [x] **After a hoop the kick-off starts in the hands,** and after a goal at the feet, as now
- [x] **The computer's players pass from the hands too.** Now they nearly always go straight for the hoop
- [x] **Longer in the hands before it goes down by itself.** It is 4 seconds (`player.carrySeconds`, with a slider in the tuning panel). 94 of 254 times in the hands
      ended with the ball back at the player's own feet, by itself or by a press. Try 6
- [x] Special still puts the ball down, so football is always one press away
- [x] A clip and a sound for the catch, so that it feels good
- [x] A script in `scripts/` for the time in the hands and what became of the keeper's throws, for saved games and for matches without a screen
- [x] Set the levels again, by the script and the targets in `docs/game/ai/`

Tried on 30 December in a copy, only the catching, two a side, 60 matches each, played by the clumsy script. A share of 60 can be about 12 points out:

| Keeper's throws that are caught | In the hands, medium | Script wins, medium | Scores a match, medium | Script wins, easy |
|---|---|---|---|---|
| None, as now | 18% | 80% | 10.3 | 88% |
| Half | 33% | 68% | 8.7 | 85% |
| All | 48% | 63% | 8.8 | 87% |

Passes from the hands between teammates were too rare in it to say anything.

**As built,** 40 matches on each level with the clumsy script: in the hands 44, 38 and 36% of the time on easy, medium and hard, and 70, 55 and 12% won. A keeper means to
roll 7 of 10 (`keeper.rolls`), but throws whenever somebody is in the way, so that about half end in a friend's hands. In the owner's own games before this it was 13%.

## Part 1b: three things from the matches of 30 December

The owner saw them while playing in the afternoon, and agreed to all of this the same day. Measured in games 32 and 35 to 39, played again from their presses
with the same scores. The seconds and points are first guesses: tune them. They are built with Part 1, because they change the same throw, the same hands and the
same levels. In this order:

### The keeper's throw, and the hint that wanders

She was 1.5 m from her keeper (game 38, 1:56). The throw came at 11.5 m a second and flew past her, and the hint jumped from her feet to the other end. It steered
her there for 3.1 seconds, for 2 of them against her stick. The same happened in game 35 at 0:50. In 7 of 21 throws with a hint it jumped more than 1.5 m, and
5 of 28 throws took longer than 2 seconds to get to somebody.

**Why, in the code:** `throwVelocity()` in `aim.ts` takes at least 0.3 seconds and adds all of her speed (`receive.lead` is 1), so from close by it is very
fast. When it misses her, `receive.ts` still counts the ball as hers, and `meet()` in `foresee.ts` finds another place, or the end of the path.

- [x] **The keeper throws better:** softly to somebody near, never faster than she can catch, not so far ahead of her, and never aimed past a wall
- [x] **The help lets go sooner:** when the ball has gone past her, after about 1.2 seconds, or as soon as she clearly steers another way
- [x] **One calm mark.** Not the hint and the ring under the ball together. It slides and does not jump, and fades when the ball is lost

### Hype from a safe corner

At the end of game 38 the team of Thailand stood on one line for 54 of 61 seconds, while 18 wall runs in 32 seconds took the bar from 8% to 96%. Nobody was
within 4 m at 17 of them. The owner: they should come and attack a little. A little is fine, not too much.

**Why, in the code:** `waitsFor()` in `ai/outfield.ts` goes back to a line as long as the ball is further than `goesPast` + 1 m into the other half. That is 2.5 m
for Thailand, 7.4 m for the USA and 8.4 m for a plain medium team. In `hype.ts` the same move pays `sameAgain` (a quarter) for ever, and all of it again after `combo.seconds`.

- [x] **They come over for a little while.** After about 5 seconds of the ball staying in that half, one player comes close for about 4 seconds and tries one
      tackle. Then they go back and wait again. Later on easy (about 8), sooner on hard (about 3). Thailand is still the team that waits
- [x] **The same move is worth less each time:** 100, 25, 13, 6 and then 0 of a hundred, until another move or a shot. Waiting does not start it again

### Holding Shoot with the ball in the hands

Now she jumps at the press and the ball leaves 0.18 seconds later. Of 16 jump shots by people, one went in.

- [x] **Holding makes a throw surer,** with the bar and the green stripe of the football shot. It does not make it go further
- [x] **A tap stays as it is now.** Held to the green it is surer, most of all from far away, and a little higher. Held too long it wobbles
- [x] **It costs something:** while she holds she walks slowly and can be tackled, and the seconds in her hands go on
- [x] A dunk by the hoop still goes at one press. A Shoot held since before the catch does not throw by itself
- [x] The computer's players use the same rule
- [x] Slam It Back (Part 2) still works: holding is before the throw, and the second press after it

Watch: a hoop from far away is worth 3, so one in the green must still miss sometimes, or hoops become better than goals.

Left out: Hype only near an opponent (she could not see why a good move gave nothing), Thailand always chasing more, a clock for attacking, and a bar that empties.

## Part 2: moves from two presses

The first press always does its own job at once, and the second adds to it. Nothing waits to see whether a second one comes.

- [x] **Give and Go:** Pass, then Pass again. The friend sends it straight back to where she is running, hands to hands and feet to feet. With two a side that
      friend is the keeper. Now the second press is only a tackle
- [x] **Slam It Back:** Shoot from the hands, then Shoot again. She jumps after her own throw, and if it comes off the rim she slams it in
- [x] **Fake Shot:** hold Shoot, then press Run. She swings, does not kick and bursts away. A defender may lunge, and the keeper may dive
- [x] **Alley-oop:** Pass from the hands to a friend near the hoop. It goes up high, and they dunk it. Three a side or more
- [x] Each has its file in `content/moves/`, a hint, a lesson in Practice, and the computer does it too

- [ ] **The dodge comes up more often.** With the ball at the feet the rainbow flick mostly takes its button, so more time in the hands should help. Count the moves
      again afterwards: no three of them should be more than half of all that people do (they were 61%)

**As built, 30 December.** In 40 matches between the computer's players, three a side: Slam It Back came off about 7 times out of 10, Give and Go half of the time and the
Alley-oop two times out of three. A slam or an Alley-oop is stopped by a keeper who jumps in time. The four are in Practice, and in the Campaign once she has a star there. With two a side
the Alley-oop is never offered. The dodge can only be counted in matches that people play: `node scripts/game.mjs`.

**Every one of them is an extra.** Two buttons at once, or two quick presses, are never needed to play or to win [1].

**Do not start a move by pressing Shoot and Run together,** and not by any two presses of Pass. In those matches Run was already held in 142 of 271 shots
from the feet and 81 of 104 from the hands, and 552 of 1,499 presses of Pass came within 0.35 seconds of the one before. Only 15 of those came just
after a pass, and nobody ever pressed Run while Shoot was held. That is why these four are free.

## Part 3: surprises

| Surprise | When | What happens |
|---|---|---|
| **Star** | About half-way | It lands on the pitch, a little nearer the team that is behind. Whoever gets to it has a full Hype bar |
| **Present from the crowd** | The match drags | Somebody in the crowd throws it onto the pitch. Whoever gets it can run faster without getting tired for 8 seconds, with a glowing trail |
| **Golden hoops** | Nobody has scored for a while | Both hoops turn to gold. The first to score in theirs gets a full Hype bar. The hoop itself counts as always |
| **Last-chance rocket** | About 20 seconds left, somebody is behind and can still catch up | They get a full Hype bar |

What the owner said about them, 30 December:

- The star: yes. The present: **only if it looks good.** On 31 December, with the picture: yes, and thrown in **when the game drags**.
- The golden hoops: **not every match**, but when nothing has gone in for a while. **Words on the screen** say so, and the players should be **in the middle of
  the pitch** when it begins, so that nobody is at a hoop already.
- The rocket: **not always.** It should feel like sudden death: the one who is behind may catch up, and the finish is intense.

Steps:

- [x] What a surprise is made of: one entry in a list, with its moment, what it does and its numbers in `content/config/`. No code asks for one by its id
- [x] The star, as the first one that can be seen running
- [x] The golden hoops. They wait until the ball and all but the keepers are in the middle third. After a time without a hoop they turn back
- [x] The rocket, with words, sound and light that make the last seconds feel big. By luck, not in every match that is close
- [x] The present, after a picture and a yes. With it a number for how much a match drags, which the crowd and the computer's players go by as well
- [x] The computer's players go for the star and the golden hoops, on easy later than she does.
- [x] A switch in Settings for a match without surprises
- [x] **Quicker restarts when the other side scores:** about a second less. Her own party stays as it is. `scoredSeconds` is one number for both now

**As built, 30 December.** In 80 matches of the computer against a script: none in 3 of 10, a star in nearly half, golden hoops in about a quarter, and a rocket in one of six.
The computer goes for the star and the golden hoops. Being faster lasts 8 seconds. How it works: [docs/game/surprises/](../../../game/surprises/README.md).

Rules for all of them:

- **The points never change.** A goal and a hoop are worth what they always are.
- **One at a time,** two at most in a short match, and the rocket on top of that. Some matches have none.
- **Not the same as last time,** if there is another that fits.
- **She sees it coming:** a mark on the ground or a light, a few words, and about three seconds.
- **Never over the ball,** and not in a kick-off, a super or a replay.

Traps:

- They are part of the match, so they belong in `src/simulation/` with the seed of the match. `excitement/` only watches and may not decide anything, so the
  present goes by a number of its own, `state.dragging`.
- Which one she had last time goes in the `Recipe`, or saved games no longer play out the same.
- A team without a super has no Hype bar (`hype.ts`), as at the start of the Campaign. A surprise that fills the bar cannot come up there.
- Between two people, nothing may favour one of them except by the score.

## Leave these alone

They work already, and the surprises should not get in their way:

- The music that hurries in the last 30 seconds, the shot in the air that still counts when time is up, and golden goal
- The Hype bar, which pays more for mixing moves. Only the same move again changes (Part 1b)
- The quiet spells. The longest one in a match was 13 seconds in the middle case and 34 at worst. If everything is loud, nothing is [2]

## What we take from others

More games, and ideas that are not in here: [docs/research/GAMES.md](../../../research/GAMES.md).

| From | What they do | What we do with it |
|---|---|---|
| EA Sports FC 26 [3] | Pass twice lofts it, Shoot twice keeps it low, and Shoot then Pass is a fake shot | Second presses, but only for a few things. FC has dozens |
| Mario Strikers: Battle League [4] | A Strike Orb on the pitch gives a super shot, and boxes are thrown from the stands | The star and the present, without the shells and bombs |
| NBA Jam [5] | Three baskets in a row and you are on fire | Nothing: see Left out |
| NBA Street [6] | Tricks fill up one big Gamebreaker shot | The Hype bar does this already |
| Rocket League [7] | At zero, play goes on until the ball touches the ground | We have our own version |

[1]: https://gameaccessibilityguidelines.com/full-list/
[2]: https://www.gamedeveloper.com/design/trinity-part-6-intensity-ramps
[3]: https://www.fifagamenews.com/playstation-controls-fc-26/
[4]: https://www.mariowiki.com/Mario_Strikers_Battle_League
[5]: https://en.wikipedia.org/wiki/NBA_Jam_(1993_video_game)
[6]: https://en.wikipedia.org/wiki/NBA_Street
[7]: https://giantbomb.com/wiki/Games/Rocket_League

## Order

1. Part 1 with Part 1b, and then one match with their daughter before anything else
2. Give and Go and Slam It Back: they work with two a side
3. The star, the golden hoops and the rocket, and quicker restarts
4. Fake Shot and Alley-oop
5. The present, if the picture gets a yes

## Left out

- **Multiball,** as decided in 050
- **On 30 December the owner said no to** trampolines, a surprise for each arena, and a big ball
- "On fire" after three scores in a row: it helps whoever is winning already, and two of the matches between two people were 1 to 16 and 0 to 17
- Shells, bombs and anything else that knocks somebody over

## Decisions

- **Surprises are back.** 050 said none unless the owner asks. They asked on 30 December, for these four.
- **Still a football game as well:** about a third of the time in the hands is the first aim. The owner has not said a number. Tune it after the first match.
- Proposed and not talked about yet: the switch in Settings, and how many there are in a match.

## Done when

- [x] A test: a pass from the hands to a teammate with nobody near ends in their hands
- [x] About a third of the time in the hands, by the script, over 60 matches or more
- [x] Easy, medium and hard are won as often as `docs/game/ai/` asks for. 30 December, 40 matches each with the script as the child: 32, 21 and 5 won
- [x] A test: no throw from the keeper to somebody near flies past them, and the hint never jumps to the other end
- [x] A test: a player who stays in a corner and repeats one move cannot fill the Hype bar on any level, and somebody comes for the ball
- [ ] By the script: throws in the green go in clearly more often than taps, and hoops are not worth more than goals over a match.
      30 December, 40 matches in the green: 34% in the green and 27% for a tap, so more often, but not by much. 6.0 goals and 4.7 hoops a match,
      and hoops count two: 6 points from goals and 9 from hoops. **Not reached.** The owner closed the folder without changing it. If it is ever a
      problem, let quick taps at the hoop miss more often, and check that easy stays easy.
- [x] A test: the golden hoops never begin with somebody near a hoop, and no surprise comes in a kick-off
- [x] A test: no surprise changes what a goal or a hoop counts
- [x] A saved game with a surprise in it plays out the same again
- [x] `docs/game/` says how catching, the moves and the surprises work
- [ ] Their daughter does Give and Go in a match without being told (owner)
- [ ] The golden hoops get people running, and nobody asks what is going on (owner)
- [ ] A match that was nearly lost has had an exciting end (owner)
