# Jump ball, a ball that warms up, and star tiles

Three things that make the normal match livelier, and perhaps a fourth. The owner chose them on 30 December 2026 from seven short staged films.

**At the end:** the match starts with everybody running for a ball that drops from the sky, passing makes the ball glow, and stars on the pitch give her
a reason to keep the ball in her hands.

**Waits for Part 1 of [catch-and-surprises](../../active/catch-and-surprises/README.md),** where a thrown ball is caught. Star tiles make no sense without it, and the
jump ball is better with it.

Read first: `docs/game/engine/`, `match/`, `moves/`, `ai/` and `library/`, and the skill `game-feel`. Where the ideas come from:
[FooBaSKILL](../../../research/foobaskill/ideas.md), [Mario Strikers](../../../research/mario-strikers/ideas.md), [Mario Hoops](../../../research/mario-hoops/ideas.md) and
[Sensible Soccer](../../../research/sensible-soccer/ideas.md).

The pictures are from the films. They were staged with the real players and pitch: they show how it could look, and none of it is in the game.

## 1. Jump ball: yes

![A light in the middle circle, and two players running to it](jump-ball.jpg)

The ball drops from high up in the middle. Jump with Shoot to catch it. A header sends it on, and if nobody gets it, it lands and it is football.

- [ ] It drops at the first kick-off, with a ring on the ground, a soft light and the words "Jump ball!"
- [ ] Both teams start equally far away
- [ ] The computer goes for it too, and on easy it jumps a little late, so that she can win some
- [ ] Every other kick-off stays as it is: after a score the other team gets the ball

## 2. The ball warms up: yes

![The ball glowing white-orange before a shot](warm-ball.jpg)

Each pass in a row to a friend makes the ball glow more: yellow, orange, then white after three. The next shot or dunk is a little stronger and gives more Hype.
It goes cold when the other team touches it.

- [ ] **The first pass glows only a little.** The owner found it a bit too much in the film. A thin yellow edge, no burst and a short faint trail, then a clear
      step up to orange and to white. The film had a yellow glow several times as big as the ball, with sparks, after one pass
- [ ] The size and strength of each step are numbers in `content/config/`, with sliders, so that the owner can set them while playing
- [ ] The next shot is stronger and pays more Hype
- [ ] A pass back to the keeper counts, because with two a side the keeper is the only friend
- [ ] The computer's team can warm it up too

## 3. Star tiles: yes

![Three tiles with stars lit up on the pitch](star-tiles.jpg)

Now and then three tiles light up. Running over one with the ball in the hands puts a star on the ball, up to three. The next goal or hoop turns them into Hype.

- [ ] Three tiles that can be seen from far off without hiding a player or the ball
- [ ] The stars go round the ball, big enough to count
- [ ] A goal or hoop pays them out. Decide what happens to them when the ball is lost or put down
- [ ] The computer goes for them as well, on easy later than she does

## 4. Bend it: maybe

![A shot curving round the keeper with a rainbow behind it](bend-it.jpg)

After a long shot, pressing left or right bends the ball a little, with a rainbow behind it. **Ask the owner before building it.**

- [ ] First count in saved games how often she still holds a direction when she shoots. If it is often, only a new press after the shot may bend it
- [ ] Then the aim help and the keepers have to know about it

## Traps

- All of it is part of the match: `src/simulation/`, the seed of the match, and saved games that play out the same again.
- **The points never change.** Rewards are Hype. A team without a super has no Hype bar (`hype.ts`), as at the start of the Campaign, so tiles would pay
  nothing there: leave them out, or give something else.
- Star tiles are one more thing on the pitch, next to the surprises in `catch-and-surprises`. They count as one: never two at once.
- That folder also has a **Star**, which fills the whole bar. Two kinds of star may confuse her: give them different looks, or give the tiles another sign.
- Additive glow turns green over the grass. In the films normal blending kept yellow and orange the right colour.

## Order

The jump ball, then the ball that warms up, then star tiles. Play a match after each one. Bend it last, if at all.

## Left out

The owner said no on 30 December to three match types: Mix-up Match, Trick Bank, and Two halves, two sports.

## Done when

- [ ] A test: a jump ball comes only at the first kick-off, and neither team starts nearer
- [ ] A test: the ball warms with each pass and goes cold when the other team touches it
- [ ] A test: stars pay Hype and never points
- [ ] A saved game with all of them plays out the same again
- [ ] Easy, medium and hard are won as often as `docs/game/ai/` asks for
- [ ] `docs/game/` says how each one works
- [ ] The first pass has a glow that the owner is happy with (owner)
- [ ] Their daughter wins a jump ball, and goes for a star without being told (owner)
