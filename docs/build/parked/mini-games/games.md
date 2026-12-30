# The eleven games

What each one is, and what to build first. How is in [technical.md](technical.md). Positions, poses and cameras of every picture are in [concept/stage.ts](concept/stage.ts), under the name given here.

All numbers are a first guess. They go in `game.json`, and playing decides. **Work** is how much is new: 🟢 little, 🟡 some, 🔴 a lot.

| Order | Game | Id | People | Way | Work |
|:---:|---|---|:---:|---|:---:|
| 1 | Penalty Heroes | `penalty-heroes` | 1 or 2 | turns | 🟡 |
| 2 | Balance Battle | `balance-battle` | 2 | at once | 🟢 |
| 3 | Hoop Rush | `hoop-rush` | 1 or 2 | turns | 🟢 |
| 4 | Copy Coach | `copy-coach` | 2 | at once | 🟢 |
| 5 | Colour Floor | `colour-floor` | 1 or 2 | at once | 🟡 |
| 6 | Freeze! | `freeze` | 2 | at once | 🟡 |
| 7 | Hurdle Dash | `hurdle-dash` | 2 | at once | 🟡 |
| 8 | Trick Trail | `trick-trail` | 1 or 2 | turns | 🟡 |
| 9 | Ball Bowling | `ball-bowling` | 1 or 2 | turns | 🔴 |
| 10 | Ball Bump | `ball-bump` | 2 | at once | 🔴 |
| 11 | Wobble Carry | `wobble-carry` | 2 | together | 🔴 |

**For all of them:**

- An eight-year-old against a grown-up: short rounds, first to three or five, and a little luck. Never help that can be seen.
- Two people are always in one picture, side by side, and nobody sits out for more than a few seconds.
- Nobody is hurt or laughed at. Losing is funny.
- One hint of a few words. If it needs two, the game is too difficult.
- Names and looks are our own. Party games like these are everywhere, but nothing is copied from one.

## Penalty Heroes

![Behind the kicker](penalty.jpg)
![Behind the keeper](goalie.jpg)

**Rules.** Five kicks each. A target moves over the goal with the stick. Hold Shoot to fill the bar and let go in the green: then the ball goes where the target is. Too early is weak, too late goes wide. The keeper gets better with every
kick. Then five saves: a ring shows where the ball will arrive and shrinks as it comes. Steer that way and press.
With two, one kicks and the other keeps goal, and they change after each kick. Level after five: one more each.

**Camera.** `penalty` and `goalie`. Low behind the kicker, a little to the right, so that the ball and the goal are both free. Turned scenery. Cut between the two.

**Borrows.** `createWorld`, `moveBall`, the bar and its timing, `dive()` and `keeperReaches()`, near misses, the net and its shaking, `goal` sounds.

**New.** `atSpot()`, the target, a keeper who guesses. `dive()` already takes a side to steer to, but finds the height by itself: that is enough for the first version.

**First version.** Kicking only, one person, the computer in goal. The keeper picks a side when the ball is kicked, right more often each time.

**Look out.** A ball that flies at the camera is hard to judge, above all at eight. The first ones are slow, and the ring matters more than the ball. If saving is no fun, leave it out: kicking is a game by itself.

## Balance Battle

![Two players with a ball on their heads](balance.jpg)

**Rules.** Both stand on a round block with a ball on their head. It tips, more and more. Lean against it with the stick. Whoever drops it first loses the round. First to three. Now and then a gust of wind, the same for both and seen
coming, so that a grown-up drops it too.

**Camera.** `balance`. Straight in front, standing still, usual scenery.

**Borrows.** The pose `ready` with the arms out: the angles are in the concept. `wind-swoosh` for the gust, `stumble` and `giggle` for losing.

**New.** `tip()`: an angle and its speed, pulled over by gravity and back by leaning. A few lines, and all the fun is in its numbers. The ball rides on `joints.head`.

**First version.** Two people, no wind, one round.

**Look out.** It has to be readable: the body leans with the stick at once, and the ball a moment later. Start gently for five seconds, and be over in thirty.

## Hoop Rush

![Low behind the thrower](hoops.jpg)

**Rules.** One minute, and endless balls. Hold, let go in the green, hoop. After each one the spot moves, and further away after every three. Three in a row makes the ball glow and count double.

**Camera.** `hoops`. Low behind the thrower, turned scenery. It cuts to the next spot, or glides if that is near.

**Borrows.** `hoopVelocity()`, the bar, the clip `throw`, `hoop` and `swish` sounds, `hoop-rings`.

**New.** Only the spots, a list in `course.json`, and more than one ball in the air at a time.

**First version.** Five spots in a fixed order, and the clock.

**Look out.** The ball leaves the picture at the top. The camera may look up a little, but the sky has an edge.

## Copy Coach

![The coach on a stage and two players](copy.jpg)

**Rules.** The coach does a dance move, and a button is shown for it. Both press it: up, down, left, right, and later Shoot. Who is right in time gets a point. It gets faster, and after a while the coach does two in a row, then
three. Twenty moves, about a minute.

**Camera.** `copy`. In front, usual scenery.

**Borrows.** The dances: `disco`, `chicken`, `robot`, `floss`, `twist`, `starJumps`. `createCoachView()` for the coach, and `capFor()` for the picture of the button.

**New.** A list of moves with their button in `course.json`, and `beat.ts`.

**First version.** Four moves and one speed, one at a time.

**Look out.** A press shows the move at once, also the wrong one: that is the joke. Always the button of what *that* person plays on. Dances start and stop at any moment, so look at how they blend.

## Colour Floor

![From straight above](floor.jpg)

**Rules.** The pitch is tiles. Run over one and it is yours, also if it was theirs. Now and then a star tile paints all round it. Forty-five seconds, and the most tiles win. On her own she plays against a computer player.

**Camera.** `floor`. From straight above, standing still. No scenery at all.

**Borrows.** `run()`, `movePlayer()` and `pushApart()`, running faster with its energy, the arena's floor.

**New.** `tiles.ts`, and a computer player that runs to the nearest tile that is not its own, slower than she does. The only one of the first five that needs a computer player.

**First version.** Two people, no stars.

**Look out.** Seen from above a player is only hair, so a ring in their colour under them, and players drawn a quarter bigger, as in the picture. Blue and pink have to differ for somebody who mixes up red and green: use a pattern
too. The score counts up while they watch, not before.

## Freeze!

![From behind the coach](freeze.jpg)

**Rules.** Dribble from far away to the yellow line in front of the coach, who looks away. The coach turns round: stop! Whoever still moves goes back a bit. First over the line wins the round. First to three.

**Camera.** `freeze`. Behind the coach, looking at the two. Usual scenery.

**Borrows.** `run()`, the ball at the feet (`follow()` in `ball.ts`), `jump` and `stumble`.

**New.** The coach's turning: always a sign first, a hand or a whistle, then half a second. How long the coach looks away comes from the seed. A ball that rolls on a little is not moving, or nobody ever wins.

**First version.** Without balls. Add them if it is too easy.

**Look out.** Everybody runs to the camera, so "forward" on the stick is down. Try it with her: if that is odd, any direction goes forward. The coach is at the front of the picture and must not hide either of them.

## Hurdle Dash

![Beside the track](hurdles.jpg)

**Rules.** Two lanes, twelve hurdles, about twenty-five seconds. Press run in time with the feet to go faster, and Shoot to jump. Hitting a hurdle knocks it over and slows down, and never stops anybody. Best of three.

**Camera.** `hurdles`. Beside and a little ahead, going along with whoever is in front, with both in the picture.

**Borrows.** `dash`, `dodgeLeap` for the jump, `lift()`, `topple.ts`, `shoe-sparks`.

**New.** `beat.ts` for running in time, and a track that goes by under them.

**First version.** Holding run is enough, and only jumping counts. **Perhaps that is all it needs.**

**Look out.** Whoever is behind is a little faster, so that it stays close. The pitch is 18 metres and this needs about 90: move the floor and the hurdles, not the arena.

## Trick Trail

![From behind the runner](trail.jpg)

**Rules.** A track with arrows. She runs by herself, steers left and right, and does the trick that is asked: flick over one, dodge past another, jump a cone, and dunk at the end. The time counts, and what is missed costs a second. With two, one
after the other on the same track.

**Camera.** `trail`. Behind and above her, going along. Turned scenery.

**Borrows.** `rainbow`, `dodge` and `slamOne` with their sounds and effects. The buttons as in a match, so it is practice as well.

**New.** The track in `course.json`: what stands where, and which trick it wants. The tricks here are a clip and a moment in time, **not** the moves of `simulation/moves/`, which need a whole match.

**First version.** Six things on a straight track and a dunk that always works.

**Look out.** The button is shown early enough: a second and a half ahead. Her hair fills the middle of the picture, so the camera stands higher than you would think.

## Ball Bowling

![A giant ball and ten penguins](bowling.jpg)

**Rules.** Five rolls at ten penguins. Aim with the stick, hold for power, let go. While it rolls, left and right bend it a little. All ten: a big party. They tumble, get up again and bow.

**Camera.** `bowling`. Low beside the ball, and it goes along. It slows down before the penguins and stays there to watch.

**Borrows.** `moveBall()` with a size of its own, `kick-burst`, `goal-confetti`.

**New.** The lane with its edges, the penguins (their shape is in the concept), and `topple.ts`: whoever is touched falls away from what touched them, and takes along whoever is behind.

**First version.** Straight rolls and penguins that fall like dominoes.

**Look out.** Real pins are hard to do and nobody needs them: which ones fall is worked out in the rules with circles seen from above, and the tumbling is only drawn. It has to be easy to hit six and hard to hit ten. The penguins laugh.

## Ball Bump

![Two players on giant balls](bump.jpg)

**Rules.** Each stands on a giant ball on a round stage. The stick rolls it, and it goes on rolling. Bump the other one over the edge. First to three. After twenty seconds the edge comes nearer.

**Camera.** `bump`. High in front, standing still. Usual scenery.

**Borrows.** `pushApart()` as an example, the sound `bounce` until there is a real boing, `ready` with the arms out.

**New.** Two circles that bounce off each other with their speed, and a round edge. `tip()` for the wobbling, which is only for show.

**First version.** Rolling, bumping and falling off. The same stage all the time.

**Look out.** Somebody who falls lands on something soft and laughs. Bumping hard has to pay, and so does stepping aside. A light person must not lose: size and weight are the same for all.

## Wobble Carry

![Two players with a plank full of balls](carry.jpg)

**Rules.** **Together.** Each holds an end of a plank with six balls on it. Walk to the other side round some cones. If one is ahead or an end is higher, the balls roll. How many get there? Then again with more.

**Camera.** `carry`. In front, going back before them.

**Borrows.** `run()`, slower, and `tip()`. The arms are in the concept.

**New.** Both are tied to one plank, and balls that roll on it: a place along the plank and a speed for each, which is one dimension and no physics.

**First version.** Only walking level: whoever is ahead tips the plank. Three balls and no cones.

**Look out.** The last one to build, because it is the most work. It is also the only one where nobody loses, so do not leave it out for that alone. A ball that falls off bounces away merrily, and nobody is told whose fault it was.
