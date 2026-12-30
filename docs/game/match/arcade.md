# Arcade: how many, who, and the match

Arcade asks one thing at a time: how many play, who they are, and then the match. The first two lie over the title, so nothing has to load.
Whatever it was last time has the ring already, so it is one press for each. Back goes one step back, and after a match she comes back to the match screen.

On the match screen both teams stand in the arena they will play in, PLAY is chosen already, and three cards say what is chosen. A press on one opens all
there is to pick from, over the middle. The players and the arena behind it show whatever the ring is on, a press keeps it, and Back does not.
How hard, the pitch size, her team and Surprise me are behind More.

```text
src/game/arcade/
  people.ts     what is asked before the match, in which order, and where Back goes
  how_many.ts   one or two
  join.ts       two people picking their faces at once, each with what they play on
  choice.ts     what can be chosen, what was, keeping it on this computer, repairing it, and Surprise me
  plan.ts       a choice made into a Plan for a match
  arcade.ts     the match screen, and the match after it, behind the wipe
  screen.ts     the cards and buttons, what each card asks, and the names on top. The cards themselves are in src/game/menus/pieces/
  reels.ts      the fruit machine
  scene.ts      the players and the arena behind it all
  pictures.ts   the little pictures of teams, arenas, kinds and levels, drawn from the lists
  sights.ts     what one piece of scenery looks like in the picture of an arena
  faces.ts      the portraits, made once
  two.ts        whether two people play, and how
content/config/arcade.json     a few words, camera, places, how they drop in, how long the reels turn
```

## What comes from where

| On the screen | Comes from |
|---|---|
| Our team | Every team in `teams.json`. See [below](#her-team) |
| Who she is | Her [profile](../profiles/README.md). Without any, the star of her team |
| Against whom | `rivalsOf()` in `lookup.ts`: every other team, but not one that looks like hers. The line is `says` in `difficulty.json`, for how they play |
| Where | `content/arenas/` |
| Pitch size | `sizes` in `arenas.json`: see [below](#pitch-size) |
| Kind of match | `match-types.json`: its `label`, its `blurb`, and what is in the picture |
| How hard | `choices.difficulty` in `match-types.json`, and `words.levels` in `arcade.json`. It shows in the others' faces |
| How long, how many a side | Nothing of their own: the kind of match says both |

A new file or entry in any of these is on the screen by itself, with a picture. There is no list to add it to.

- **A match type** shows its target score, or how much a hoop or a goal counts if that is more than usual, or how long it lasts, and below that how many play.
- **An arena** shows its own sky and floor, and whatever it has that is in `sights.ts`. A new piece of scenery that an arena is known for
  wants a line there, named as the piece: the inside of an SVG of 100 by 100, with the ground at 64.
- **A team** shows its badge on its shirt and shorts. If its shirt is nearly the colour of another's, name that team in `looksLike` in
  `teams.json`. One of the two is enough. They then never meet, in Arcade or anywhere else. A test compares the shirts.
- **Up to twelve** choices are easy to read in one go. From seven on there are four in a row, with smaller pictures and names
  (`.four`), or their words would not fit. The panel must not get wider than that, or it covers the faces at the sides. With more than twelve the cards get small (`columnsFor()` in `pieces/choices.ts`).

**Another thing to choose** is a field in `Choice`, a line in `choices()` and `repaired()`, an entry in `parts` in `screen.ts`, and a word in
`planArcade()`. It goes behind More: `isMain` is only for the three cards, and there is no room for a fourth. Think twice: a kind of match can say most things.

## Her team

One team is hers everywhere: here, on the tour, in practice and on the title. **Ask `herTeam()`** and never take the first in the list. Whoever has a profile has
[a team of their own](../profiles/README.md#the-team-of-a-person), so "Our team" is not here or on the map for them. The rest of this is for whoever has none. `withTeam()`
changes it: she becomes its star, and whom she plays changes only if the two cannot meet. An older choice, without a team, counts as the team of whoever she was.

- **The end of a team** is lit in its `glow`. Blue and Red have none: they have one of the arena's two colours, by `end` in `teams.json`, on whichever side they are.
- **Two that look too much alike** never meet: `looksLike`. Red and the USA, and Thailand and Sunset.
- **On the tour** `homeSide()` in `campaign/match_plan.ts` says who is at home, and the hello, the match, the ending, the final's crowd and the map all ask there. In
  her own country, or that of a team like it, it is the first team that she can meet, with the words in `tour.standIn`.
- The tour asks once, before the map, if she never said. Later it is the button under Passport.

## Pitch size

`sizes` in `arenas.json` has a name, a few words and a number of times for each. Another one is one more entry. `arenaOfSize()` in
`src/presentation/arena/size.ts` makes the arena from it: the camera sees all of it, and what stands beside the pitch moves along. Goals, hoops, players
and the ball stay as they are. The arena files know nothing of it. The arena in the recipe is the one that was played on, so old games still play.

Without a screen, on easy with the clumsy script, 20 matches each: Small has 18 scores in two a side and 25 in five, and Big 10 in both. With two a side she won all
20 on Small and 10 on Big. Try it with `scripts/matches.mjs --size=big`, or `/?play&size=big`. The Campaign is always Normal, because it was balanced there.

## From a choice to a match

1. `Choice` is plain words: ids and a level. `keptChoice` has it in `localStorage`, under `kick-and-dunk.arcade`, from the moment something is
   picked. Reading goes through `repaired()`, which puts back to the usual whatever is broken or no longer exists, one by one.
2. `planArcade(choice, address)` says it in the words of the address and asks `planGame()`. So there is one way to make a match, and whatever is
   in the address of the page still wins, for checks.
3. `Plan.start()` makes the `Recipe`, which is kept with a [saved game](saved-games.md). Whatever else she may choose one day has to end up in
   there, or old games will not play the same again. `tests/simulation/arcade-kinds.test.ts` plays every kind to its end, twice.
4. Again starts the same `Plan` with other luck. New match on the ending, or stopping halfway, comes back to the screen.

**Who she is** counts everywhere: `whoSheIs()` is asked by the title, the tour and practice too.

**A team from the tour plays as it does at home** (`style` in the country's file), and its captain waves and dances as there. Any other team has a
style by luck.

**Surprise me** is in More, because it was pressed by mistake when it was near PLAY. It turns the three reels in `REELS`, and each lands on something else than before. It leaves alone who she is, the size of the pitch and how hard it is. What
comes out is known and kept before they turn, so PLAY in the middle of it plays that.

## Fast, and nothing left behind

- The next arena is made behind the one that is seen, one piece for each picture, and shown when all of it is there: `goTo()` in `showcase.ts`. The last
  three stay (`showcase.arenasKept`), so going back to one takes no time. The rest is thrown away.
- Whoever goes and comes is `leave()` and `arrive()`. After a hundred changes there is as much on the graphics card as after ten.
- A big painting with thousands of little shapes gets `{ crowded: true }` from `drawn()`. The processor then paints it, which stops the picture for a
  third of the time. For a painting with few shapes, or a crowd, it is slower: measure both.

## Two people

Each of them presses something on what they want to play on, the first on the left, and picks their face with the same (`join.ts`). A face that is taken
cannot be picked, and when both have one it goes on by itself. With fewer than two profiles, somebody new is made first. The How card then says whether they play **against** each
other or **together**. How they play lasts until the page is closed. Who the two were,
and what they play on, is remembered. The Campaign and Practice are for one person: opening one of them, or choosing somebody in Teams, calls `playAlone()`, or Settings and Controls would
still show two.

- **What they play on** is a list of two seats in `src/game/input/seats.ts`: `keyboard`, `left` or `right` (half a keyboard each), or the number of a gamepad.
- **Two at one keyboard:** the first presses any key on their half, and then the page shows the second which half is free. Each picks a face with their own keys.
  Somebody whose friend takes a controller gets the whole keyboard.
- **The next time** they have the same seats at once (`seats.again()`), if there is no doubt. A gamepad has another number after a reload, so it is kept by what
  it calls itself. Two of one kind say the same, so then both are asked. To choose again: Change controls, Back, or a press on something that is nobody's, until both have a face.
- **In the menus** after joining on one keyboard, each half works: its own directions move the ring, and its keys for passing and shooting press.
  They are read from what each has as keys (`input.halfKey()`), and `openMenu()` listens to them. Arrows, Enter, Space and Escape always work as well, for whoever reaches for them.
  A name that is being typed gets its letters. In Settings, Controls, Change buttons (`triesKeys`) their keys move the ring but press nothing, because there they are tried out: use Enter or the mouse.
  When one of two stops the game, the other may still be tapping to shoot. On the pause card (`midPlay`) such a press counts once nobody has made one for a moment
  (`controls.stillTapping`), also on gamepads. Campaign, Practice and choosing somebody in Teams are for one, so from there on nobody has a half until two people join again.
- **Controls of their own** are in `src/game/input/controls.ts`: for each person one set for a whole keyboard, one for each half, and one for a gamepad, each with
  its changes. Those of the first are also the ones of somebody who plays alone, where they always were in `localStorage`. The second has `.2` behind the same name.
- **A key belongs to one of them.** Taking one that the other has swaps the two, and Change buttons says so. If what was kept clashes, the second gives way.
  Two gamepads have nothing to do with each other.
- **Controls in Settings,** and Change buttons in it, have a tab for each while two people play, with only what they play on. L1 and R1 turn it. In Change buttons whatever is held lights up, also on a tab that is
  not open, so a keyboard that misses keys is found out there.

- **In the match** each is their own player: `planGame()` gets them as `her` and `friend`, already in their teams. When only the address says `two`, the other is the star of the
  other team, or the next one of hers. Together it is at least three a side, or there would be nobody of the computer to help (`perSide()`). `Plan.people` has both, hers first.
- **Whose presses go where** is `src/game/input/seats.ts`. `input.command(0)` and `input.command(1)` hear only that person's own seat, and `input.command()` hears
  everything, as when she is alone. `input.setPeople(2)` says that only their own controls count now, and `play.ts` does so. Pause and menus listen to both. On a page where both choose at once, `input.pressesBySeat()` says who pressed.
- **Some programs make a second gamepad out of a real one.** So two that press at the same moment are taken for one, and the second person has to press alone.
- **A gamepad that is gone** stops the match, and the pause card says whose. Plugged in again it may have another number, and gets its seat back anyway.
- **Against each other there is no quiet help, no style of the other team, and nothing is remembered** about wins: somebody always wins.
- **In the match** each has their own ring, name, hints and colour (`colorOfPerson()`): whole and cyan, or broken and pink. Both teams are cheered for when a person
  plays in each, and each then has a Hype bar.
- **Each can change player or not.** Playing in Settings has a row for each of the two while they play. The mark on the teammate they would get is in their colour.

## Look at it

`/?arcade` opens the match screen at once. Try it with the arrows and Enter only, at 1024x768, on Low, and with Calm in Settings, where nobody falls and
nothing spins. `npx playwright test arcade` does so with the keyboard and with a pretended gamepad,
and `npx playwright test two-players one-keyboard` with two of them, and with two people at one keyboard.
