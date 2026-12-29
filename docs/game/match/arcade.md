# Arcade: the whole match on one screen

Arcade on the title opens a screen with both teams standing in the arena they will play in. PLAY is chosen already, so pressing the same
button twice always plays the last match again. Everything else is one step up from it, as five round pictures: who she is, against whom,
where, what kind of match and how hard. Choosing is only looking: whatever is lit is picked, and the picture behind changes with it.

```text
src/game/arcade/
  choice.ts     what can be chosen, what was, keeping it on this computer, repairing it, and Surprise me
  plan.ts       a choice made into a Plan for a match
  arcade.ts     the screen, and the match after it, behind the wipe
  screen.ts     the buttons, the row of cards, the names on top, and where the arrows go
  reels.ts      the fruit machine
  scene.ts      the players and the arena behind it all
  pictures.ts   the little pictures of teams, arenas, kinds and levels, drawn from the lists
  sights.ts     what one piece of scenery looks like in the picture of an arena
  faces.ts      the portraits, made once
content/config/arcade.json     camera, places, how they drop in, how long the reels turn
```

## What comes from where

| On the screen | Comes from |
|---|---|
| Who she can be | Every saved player of the first team in `teams.json`, not the keepers. The star of the team is first |
| Against whom | `rivalsOf()` in `lookup.ts`: every other team, but not one that looks like hers |
| Where | `content/arenas/` |
| Kind of match | `match-types.json`: its `label`, its `blurb`, and what is in the picture |
| How hard | `choices.difficulty` in `match-types.json`. It shows in the others' faces |
| How long, how many a side | Nothing of their own: the kind of match says both |

A new file or entry in any of these is on the screen by itself, with a picture. There is no list to add it to.

- **A match type** shows its target score, or how much a hoop or a goal counts if that is more than usual, or how long it lasts, and below that how many play.
- **An arena** shows its own sky and floor, and whatever it has that is in `sights.ts`. A new piece of scenery that an arena is known for
  wants a line there, named as the piece: the inside of an SVG of 100 by 100, with the ground at 64.
- **A team** shows its badge on its shirt and shorts. If its shirt is nearly the colour of another's, name that team in `looksLike` in
  `teams.json`. One of the two is enough. They then never meet, in Arcade or anywhere else. A test compares the shirts.
- **More than nine** in one row go into two.

**Another thing to choose** is a field in `Choice`, a line in `choices()` and `repaired()`, an entry in `parts` in `screen.ts`, and a word in
`planArcade()`. Think twice: five is what fits, and a kind of match can say most things.

## From a choice to a match

1. `Choice` is plain words: ids and a level. `keptChoice` has it in `localStorage`, under `kick-and-dunk.arcade`, from the moment something is
   picked. Reading goes through `repaired()`, which puts back to the usual whatever is broken or no longer exists, one by one.
2. `planArcade(choice, address)` says it in the words of the address and asks `planGame()`. So there is one way to make a match, and whatever is
   in the address of the page still wins, for checks.
3. `Plan.start()` makes the `Recipe`, which is kept with a [saved game](saved-games.md). Whatever else she may choose one day has to end up in
   there, or old games will not play the same again. `tests/simulation/arcade-kinds.test.ts` plays every kind to its end, twice.
4. Rematch starts the same `Plan` with other luck. Arcade on the ending, or stopping halfway, comes back to the screen.

**Who she is** counts everywhere: `whoSheIs()` is asked by the title, the tour and practice too.

**A team from the tour plays as it does at home** (`style` in the country's file), and its captain waves and dances as there. Any other team has a
style by luck.

**Surprise me** turns the three reels in `REELS`, and each lands on something else than before. It leaves alone who she is and how hard it is. What
comes out is known and kept before they turn, so PLAY in the middle of it plays that.

## Fast, and nothing left behind

- The next arena is made behind the one that is seen, one piece for each picture, and shown when all of it is there: `goTo()` in `showcase.ts`. The last
  three stay (`showcase.arenasKept`), so going back to one takes no time. The rest is thrown away.
- Whoever goes and comes is `leave()` and `arrive()`. After a hundred changes there is as much on the graphics card as after ten.
- A big painting with thousands of little shapes gets `{ crowded: true }` from `drawn()`. The processor then paints it, which stops the picture for a
  third of the time. For a painting with few shapes, or a crowd, it is slower: measure both.

## Room for a second person (100)

Nothing of it is seen. Search for `100:` in `src/game/arcade/`: `people` is a list already, with `arcade.people` saying how many of it count, the place left
of PLAY is free, and `inPlaces()` says where a second one stands.

## Look at it

`/?arcade` opens the screen at once. Try it with the arrows and Enter only, at 1024x768, on Low, and with Calm in Settings, where nobody falls and
nothing spins. `npx playwright test arcade` does so with the keyboard and with a pretended gamepad.
