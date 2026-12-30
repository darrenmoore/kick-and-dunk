# 110 More arenas

Five more places to play, each with one thing that makes it feel different.

**At the end:** Sunny Beach, Penguin Rink, Candy Court, Dino Volcano and Moon Base can be chosen in Arcade, open from the start.

Read first: `docs/game/arena/` (above all `new-arena.md` and `gotchas.md`), `docs/game/engine/` (elements).
Picture: [arena-ideas.png](../../parked/pictures/arena-ideas.png), which is a sketch: the real
ones have to look as rich as Sunset City.

070 also has "More crazy arenas" on its list. This folder is that, so take the line out there when this starts.

## The arenas

| Arena | What is different | What she reads |
|---|---|---|
| Sunny Beach | Sand: the ball stops soon, so throwing beats rolling | The ball stops in the sand. Throw it! |
| Penguin Rink | Low `grip`: everybody slides, and the ball rolls on and on | Slippy! Everybody slides. |
| Candy Court | Jelly bumpers knock the ball away, faster than it came | Boing! Jelly bounces the ball. |
| Dino Volcano | Boost pads, and the volcano erupts at every goal | Zoom pads! Score and it erupts. |
| Moon Base | Low gravity: high jumps, and a ball that floats | Everybody jumps super high! |

One difference each. Two at once, and nobody can tell why the ball did that.

## Steps

One arena at a time, in this order, from least to most new code. Play each one before starting the next.

- [ ] **Sunny Beach.** New: sea with moving waves, and beach huts. Palm trees, sky and crowd are there already. Bright daytime
      `light`, with the players and ball still easy to pick out from the sand. Sand is a new floor for the looks, with a low
      `bounce`, and a new number for floors, `drag`: how many times faster than usual a rolling ball slows down, 1 when left out.
      Follow "A field on an existing kind" in `docs/game/content/adding.md`. Start at 6, which stops a pass in about 8 m. Leave
      `grip` at 1: even at its limit of 2 a pass rolls 24 m, and it makes the players quicker as well
- [ ] **Penguin Rink.** New: an ice floor, igloos, falling snow, and penguins in the crowd as a setting of the crowd
      piece. Northern lights from the `sky` piece's colours if that is enough
- [ ] **Dino Volcano.** New: a dark rock floor with glowing cracks, a volcano that erupts through `onScore()`, and a
      dinosaur that walks past behind the fence, made like `train.ts`. Boost pads exist, looks and rules
- [ ] **Candy Court.** New: lollipops and ice-cream hills, and a jelly bumper. Its floor can be `grass-stripes` in pinks.
      The bumper needs a new kind of rule: `ElementRules` can only be solid or give a boost
- [ ] **Moon Base.** New: domes, a rocket that takes off at a goal, the Earth in the sky, and gravity as a number in the
      arena file (below)
- [ ] For each: its picture, and a sound or two that belongs there, such as a splat or a roar
- [ ] `docs/game/arena/` and `docs/game/engine/`: gravity, bumpers, and anything that cost time

## Gravity for each arena

No arena file can say this yet. Add `gravity` as a share of the usual, 1 when left out, following "A field on an
existing kind" in `docs/game/content/adding.md`. What has to change with it:

- Falling, for players and balls: `src/simulation/player.ts` and `ball.ts`
- Aiming at the goal and the hoop: `src/simulation/aim.ts`. Miss this and every shot goes over
- Keepers and the computer: `src/simulation/keeper.ts`, `ai/goalkeeper.ts` and `ai/sight.ts`. In `ai/goalkeeper.ts`, the time
  to the top of a jump becomes the push divided by this arena's gravity
- Whatever 030 and 040 added. Search for `gravity` again when starting

Not `src/presentation/match/player.ts`: it compares with the push, which keeps the usual gravity (below).

The trap: `jump()` works out the push from the height wanted and the gravity. Give it the moon's gravity and she jumps
exactly as high as on Earth, only slower. The push has to use the usual gravity, and only the falling the moon's.

At 0.45, a 1.2 m jump becomes about 2.7 m, which is as high as the hoop. Try that first.

## Left out

Other shapes of pitch, more goals, weather that changes during a match, and things that hurt: lava is only scenery.

## Decisions

- Penguins and dinosaurs cheer and wobble. They never come onto the pitch.
- Elements stand in matching pairs, so that neither team gets a better pitch.
- The volcano glows and throws sparks. No sudden flash and no loud bang, as for everything else.
- More ideas, for another day: Under the Sea, a castle with a drawbridge, a cloud with a rainbow, a giant's kitchen.

## Done when

- [ ] In each arena, 100 fast matches finish with no errors, no stuck ball and goals at both ends
- [ ] A test shows a jump and a shot at the hoop working at the lowest and highest gravity allowed
- [ ] Every move there is by then works at the lowest gravity
- [ ] Each stays within the draw calls in `docs/game/arena/README.md`, and runs as smoothly as Sunset City
- [ ] The ball, players and lines are easy to see in every one, on High and Low
- [ ] The ball on sand is fun and not annoying (owner)
- [ ] She has a favourite (owner)
