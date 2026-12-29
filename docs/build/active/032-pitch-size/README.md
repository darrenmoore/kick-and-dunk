# 032 Pitch size

Small, Normal or Big: one more thing to choose in Arcade.

**At the end:** she picks a size in Arcade, sees the pitch behind the menu change, and plays on it in any arena.

It comes before 033, which gives the Arcade screen a new look and needs to know everything there is to choose. Read first: `docs/game/match/arcade.md`,
`docs/game/arena/`, `docs/game/camera/`.

## The sizes

Every arena is 18 by 11 metres now. A size is a number of times that, in `content/config/arenas.json`, so it fits any arena.

| | Times | From 18 by 11 | What it is like |
|---|---|---|---|
| Small | 0.8 | 14.5 by 9 | Quick and silly, goals all the time |
| Normal | 1 | 18 by 11 | As now, and the usual choice |
| Big | 1.3 | 23.5 by 14.5 | Room to run, and passing is worth it |

Goals, hoops, players and the ball stay the same size. A fourth one, Huge, is one more entry. Try it once Big feels right.

**Tried without a screen on 29 December,** on easy with the clumsy script. Only 3 to 6 matches each, so a hint and not a measurement:

| Pitch | Two a side, 2 minutes | Five a side, 2 minutes |
|---|---|---|
| 18 by 11 | 10 to 3 | 15 to 1 |
| 23.5 by 14.5 | 3 to 2 | 6 to 0 |
| 29 by 17.5 | 6 to 2 | 3 to 2 |

No match had an error or a stuck ball, also on 14 by 8.5. So bigger pitches may also help 050, where five a side is far too easy.

## What fits by itself, and what may not

| | |
|---|---|
| **Fits** | Walls, lines, floors and scenery read the size from the arena. Line-ups are shares of the pitch. The file allows 14 to 36 by 8 to 22 |
| **The camera** | An arena file says where it stands. `cameraForWholePitch()` works that out for another size, and only has to be used here |
| **Look at it** | Scenery that was placed by hand in each arena, the front crowd, the players' names, and how small everybody gets on Big |
| **May need numbers** | Whatever is in metres: how far a keeper throws, how far the computer shoots from, headers, Wall Run, how long her run energy lasts |

## Steps

- [ ] The sizes in `arenas.json`, and one function that makes an arena of another size: pitch, camera, and pieces with places of their own
- [ ] `size` in the address, for checks. `planGame()` uses it, so the arena in the saved game is the one that was played on
- [ ] `size` in `Choice`: kept, repaired, and Normal for whoever has an older choice saved
- [ ] In Arcade, on the screen as it is now. The scene behind changes with it. Surprise me leaves it alone
- [ ] Look at all six arenas in Small and Big, at High and Low, with ten players
- [ ] Measure with `scripts/matches.mjs --size=`: two, three and five a side, on each size. Change numbers only where a match is not fun
- [ ] Frames a second on Big, five a side
- [ ] `docs/game/match/arcade.md` and `docs/game/arena/`: the sizes, and how to add one

## Decisions

- **Only in Arcade.** The Campaign stays on Normal, because its matches were balanced there.
- **Any size with any kind of match.** Nothing is forbidden, and nothing changes the size for her.
- The arena files stay as they are: a size is not a second copy of an arena.

## Done when

- [ ] 20 fast matches on each size, with two and with five a side, finish with no errors and no stuck ball
- [ ] On Normal every match comes out exactly as before
- [ ] An old saved game still plays, and one played on Big plays again the same
- [ ] The whole pitch and both goals are in view on each size, in every arena
- [ ] She has a favourite size (owner)
