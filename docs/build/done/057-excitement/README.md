# 057 Excitement

**Finished 2026-12-29.** What only the owner can say is in `../../active/initial/PROGRESS.md`.

Weaving past somebody should look and sound as good as it feels, as when a car just misses another in Burnout.

**At the end:** she runs round a defender, there is a poof at her feet and a whoosh, the crowd starts to rise, and by the time she
shoots the whole place is holding its breath.

Read first: `docs/game/engine/` (events), `docs/game/audio/`, `docs/game/library/`, the `game-feel` skill. Best after 030, which brings
the tricks, but the first two moments need only what is there now.

## Moments worth showing

A watcher looks at every step of the match from outside and finds close calls: who, past whom, where, and how good it was from 0 to 1. Faster,
closer and a sharper turn make it better.

| Moment | When |
|---|---|
| Past somebody | With the ball, close by an opponent who was in front of her and is now behind |
| Missed me! | An opponent's tackle just misses her |
| Weaving | One dodge after another. Each in the row is shown bigger |
| Sharp turn | Turning hard at full speed, away from somebody close by |
| Nicked it | Getting to a loose ball just before somebody else |
| Through the middle | A pass or shot that only just gets between two of them |

A list, one file for each, so more can be added.

## What she sees and hears

- **Small:** a poof of dust on the ground and a short whoosh
- **Good:** skid marks that fade, a streak of wind in her team's colour, an "oooh" from the crowd
- **Great, and rare:** a ring on the ground, sparks at her shoes, a small word such as SMOOTH! or TOO QUICK!, and a very short slow-down

## Excitement

One number for the match, from 0 to 1. It goes up with close calls, tricks, combos and coming near the goal with the ball, and sinks slowly.
The last seconds and an even score keep it higher. It drives, a little at a time:

- the crowd: from a murmur to clapping to a roar held back, jumping higher, more glow sticks
- the music: brighter and closer as it rises (`setHype()` in the audio does this, but only pausing uses it now), later with extra drums
- the pitch's glowing edges, the trail of the ball, and how strong the poofs are
- while a shot is charging with excitement high: the crowd goes quiet, then the kick and everything at once

## Rules

- **Not every time.** Each moment has a rest of its own and a chance, better ones more often. If it is always there, it is nothing.
- **Never in the way:** on the ground or behind her, never over the ball. Nothing bright near the goal she shoots at.
- It never changes the result. A slow-down gives fewer steps, not different ones, and is never while somebody else is about to shoot.
- The other team gets the small ones only. With two people, each gets all of them in their own colour.
- With less movement: the sounds, dust and nothing that shakes, flashes or slows down. Limited flashing, as everywhere.
- All of it in `content/config/`, with sliders: how close, how often, how strong.

## Steps

- [x] `close-call` for past somebody and missed me, tested, and counted in fast matches: about four to eight a match for her
- [x] Poof, whoosh and "oooh" for those two
- [x] The excitement number, with crowd and music following it. Shown with `?debug`
- [x] The other moments, then the great ones
- [x] The quiet before a big shot
- [x] Each effect in `/tools/library/`, each sound in `/tools/audio/`
- [x] Guides: how to add a moment, how excitement is worked out ([docs/game/excitement/](../../../game/excitement/README.md))
- [ ] Play it with sound on: is it too much, too little, too loud? (owner). All of it is in the tuning panel under "Excitement"

## Decisions

- **Not an event of the match.** The watcher is given the state before and after a step. So the match and its saved games know nothing of it, and
  it can be changed without old games playing differently.
- **How often, for her, in a whole match:** see [the guide](../../../game/excitement/README.md#small-good-and-great). "Through the middle" needs two
  opponents, so it is rare with two a side.
- **Dodges build up**: ooh, OOH, OOOOH. The second in a row is always shown, and the third is a great one.
- **A dodge is shown a quarter of a second later, when it has worked.** Before, some of the praise came just as she lost the ball.
- **The crowd is nearly quiet in the middle of the pitch** and swells as she runs at the goal. When the others score it drops, with a short "awww".
- **Not after a score**: a dodge that ends in a goal gets the goal's own show.
- **Weaving also counts going twice past the same one**, or it would never happen with two a side.
- **Dust for small ones is the same for everybody**, with only a touch of the team's colour: red dust looked like something else.
- **Two people in the same team:** the second gets yellow, then green, then pink.
- **After a goal:** another dance each time, and now and then a picture in the sky, never the same twice running.
- **No extra drums in the music.** They would need a second recording that keeps time with the first.
- **Combos and Hype (030)** should call `thrills.raise()`. A flick up counts a little already.

## Done when

- [x] A test shows that a match comes out the same with all of it off
- [x] As smooth as before, on High and Low: no difference that could be measured, and no more things to draw
- [x] In a whole match the ball is never hidden by it: two and a half minutes with as much of it as there can be, compared with the same match without it
- [ ] Somebody watching says "ooh!" (owner)
