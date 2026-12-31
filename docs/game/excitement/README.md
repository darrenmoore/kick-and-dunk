# Close calls and excitement

She runs round a defender: dust flies up, there is a whoosh, and the crowd goes "oooh". And one number says how exciting the match is
just now, which the crowd, the music and the lights follow. Everything can be tuned: the four lists called "Excitement" in the tuning panel.

## From the match to the picture

| Step | Where | What it does |
|---|---|---|
| 1. Notice | `src/simulation/excitement/watcher.ts`, and a file for each kind in `moments/` | Is given the state before and after a step, and its events. Says who got the better of whom, where, how good it was from 0 to 1, and how many in a row (`row`) |
| 2. How exciting | `src/simulation/excitement/level.ts` | One number from 0 to 1, `hush`, and `letOut` when a hush ends |
| 3. Choose | `src/game/excitement/choose.ts` | Most are not shown. The rest are small, good or great |
| 4. Show | `closeCall()` and `bigKick()` in `src/presentation/match/show.ts`, drawn by `close_calls.ts` next to it | Dust, wind, marks on the ground, a word |
| 5. Hear | `src/game/excitement/thrills.ts`, which also joins all of this together for `play.ts` | The whoosh, the crowd's "oooh", the loops of the crowd, and the music |

It is a watcher from outside and not an event of the match, so that the match and its saved games do not know about it: a test makes sure
that nothing else in `src/simulation/` imports the folder. It has no memory worth saving, so a saved game that is looked at again could
show the same close calls.

**Only what has worked.** A dodge is held back for `watch.proveSeconds`, until she still has the ball (or a friend has) and nobody is nearer than
`clear`. The ball gets a bit longer to arrive (`flightSeconds`), and after that it is forgotten. Praise just as she loses the ball feels like
being laughed at. What the ball does, as in `through`, is shown at once.

## Small, good and great

- **Small:** dust in one of four shapes, or little stars, a whoosh and a quiet "ooh".
- **Good:** also glowing marks from her shoes, one of four kinds of wind, and a louder "ooh".
- **Great:** also a ring with rays, sparks at her shoes, a word, a long "ooooh" and a very short slow-down.

**One by itself** has a rest and a chance for each size, in `excitement.show`, and has to be better than `small.from`. One that is much better than
the last (`clearlyBetter`) does not wait. `often` makes one kind likelier than another. If it is always there, it is nothing, so when you add a
kind, count again and turn others down.

**Dodges in a row build up**, whatever the luck: the second within `moments.weaving.withinSeconds` is a good one, and the third
(`show.row.greatFrom`) a great one. The whoosh gets higher and the crowd louder each time. After the third it is quiet for `show.row.restSeconds`.
Losing the ball ends the row. If there was a great one only just before, the third is a good one.

For her in a whole match, two a side: about 5 if a clumsy script plays that never means to dodge, 7 if the script plays like the owner, 13 in the
owner's own match of 28 December, and 19 with one or two great ones if a script dances round people all the time.

Every look, word and recording is picked from a list without the one before it. To add a look, make an effect
([../library/adding.md](../library/adding.md)) and give it a line in `AT_HER_FEET`; a wind goes in `wind.ts`, a word in `excitement.words`.

## Add a kind of moment

1. Copy a file in `src/simulation/excitement/moments/`: `past.ts` for running, `through.ts` for the ball. `find(scene)` looks at now, at a while
   ago (`scene.ago(0.5)`), at the events or at what was found lately (`scene.calls`), and gives back who, whom, where and how good. It keeps
   nothing itself. The watcher leaves out the same thing twice within `againSeconds`.
2. Put it in the list in `moments/index.ts`, and its numbers and `often` in `content/config/excitement.json`. If it goes by other moments, as
   weaving does, it comes last.
3. If it should not sound like a whoosh, name another sound in `excitement.sounds`. Words of its own go in `excitement.words`.
4. Test it in `tests/simulation/excitement.test.ts`: once where it is one, and once where it only nearly is.
5. Count it in whole matches, played by the clumsy child, before you say how often it may be shown. What seems rare often is not: she passes
   somebody every ten seconds.

## How exciting it is

It always moves towards a usual value, quickly up (`riseSeconds`) and more slowly down (`sinkSeconds`). Usual is `calm`, much more when her team
has the ball near the goal, and a little more in the last seconds and with an even score. On top of that come jumps, in `level.up`: a close call
(more for each in a row), a trick, a tackle that gets the ball, a save, a near miss. For her own team's goal it goes to 1, and when the others score it
drops to `theirScore`. The moves of her team raise it too (`cheer()` in `thrills.ts`): more for each in a row (`combo`), for a full Hype bar and for a super.
The crowd goes "oooh" from the second in a row and wild from the fourth, by `crowd` in `hud.json`. For anything else: `thrills.raise(by)`.

**It needs its low as much as its high**: about 0.2 in the middle of the pitch and 0.6 to 0.7 with the ball by the goal. A test plays matches to make
sure. Jumps that come often push the low up until nothing feels exciting, so keep them small.

`?debug` shows the number, and `hush` when it is on.

| Follows it | Where |
|---|---|
| Crowd: talking, then clapping, then a rumble, each louder | Three loops, by `setLoudness()` |
| Crowd: more of them hop, more glow sticks | `onExcited()` of a piece, see [../arena/pieces.md](../arena/pieces.md) |
| Music: opens up | `setHype()` |
| Light running along the sides of the pitch | `markings.ts` |
| Wider and longer trail behind the ball, stronger dust | `show.ts`, `close_calls.ts` |

**When nothing happens for a while** the crowd claps slowly (`crowd-come-on`). That goes by another number, which is part of the match: [../surprises/](../surprises/README.md#does-the-match-drag).

**The hush:** when it is exciting and she winds up a big shot near the goal, with nobody within `hush.room`, there is a gasp, and crowd, music and
lights nearly stop. Letting go brings everything at once: a boom, a ring of dust and rays, and the crowd again. If the shot never comes, the crowd
breathes out (`crowd-ohh`). It is rare on purpose (`restSeconds`). The gasp and the boom need `leastSeconds` between them, and a
perfect shot is let go soon after `charge`, so do not begin later. While anybody winds up a super it is just as quiet, whoever it is, so that
the hit is big.

## What must stay true

- **It never changes the result.** It only reads, its luck is its own, and slow motion means fewer steps and not different ones. A test plays a
  match with and without all of it.
- **Never over the ball.** See-through effects leave a hole where the ball is: [../library/adding.md](../library/adding.md). The word is beside
  her, on the side where the ball is not, and makes way for the ball and for her.
- **Nothing bright near a goal she shoots at** (`plainNearGoal`): only dust and wind there. A great one is not spent there: it is shown as a good
  one, and the next may still be great.
- **Nothing is painted in the middle of play.** All the words are painted on one sheet behind the loading picture (`small_word.ts`), because even one
  costs a picture or two. The blue in that painting becomes somebody's colour when it is drawn.
- **No slow-down while somebody else winds up a shot**, or it would feel as if their shot was taken from them.
- **The others get small ones only**, and seldom. It should be hers.
- **A calmer picture** has the sounds, small dust, the marks and a word that keeps still. No rays, wind, sparks or slow-down.

## Look at it

- Each effect at `/tools/library/`, each sound at `/tools/audio/`, under Tricks and Crowd.
- In a match, set "In a row: which one is great" to 2 and both rests under it to a few seconds in the tuning panel, and do not save.
- "Three dodges!" at `/tools/audio/` plays the sounds of a whole row, the hush that ends in nothing and the "awww".
- Look at several pictures one after another, a tenth of a second apart, in both views: what looks fine in one is often over her face in the next.
