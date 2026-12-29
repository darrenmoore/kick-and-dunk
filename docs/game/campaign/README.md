# The campaign

Her team flies round the world and plays the home team in each country. Campaign on the title opens it, and so does `/?campaign`. The flag
on that button is the country that comes next, and once she has won the cup, the cup is there (`next_stop.ts`).

```text
content/tour/<id>.json     one country: its arena, team, captain, how good they are, and what the captain says
content/config/tour.json   which country comes after which, the globe, the cameras and how long everything takes
src/content/country.ts     what is in a country file, and the check
src/game/campaign/
  campaign.ts      what comes after what. Everything 3D goes through `change()` in main.ts
  map_screen.ts    the map: names, the row of stops, the buttons
  globe.ts         the world itself, and turning it. lands.ts has the land, plane.ts her plane and a champion's banner, blocks.ts the pieces to build with
  place.ts         finds places/<flag>.ts: a flag, a little picture and a landmark for each place
  hello.ts         the captain close up. bubble.ts is what they say
  after.ts         what `createEnding()` shows after a match here: the stamp, "So close!", or the cup with every captain beside her
  passport.ts      the page of stamps, and the whole passport, where the medal lands after the first cup. stamp.ts draws a stamp and the medal
  match_plan.ts    turns a country into a match, lays its numbers over the difficulty, and puts everybody she met behind the fence in the final
  progress.ts      how far she is
  next_stop.ts     the flag or the cup for the title
  later.ts         moves and gold stamps: empty until 030
```

## Look at it

| Address | What it shows |
|---|---|
| `/?campaign` | The tour as she has it |
| `&at=japan` | The tour as if she had won everything before Japan. Nothing is remembered |
| `&campaign=hello&at=usa`, `won`, `lost` | Straight to that page |
| `&campaign=crowned&at=final` | The passport after the first cup, and then the map with the banner |
| `&minutes=0.1`, `&mute`, `&quality=low`, `&assist=1` | As in [a match](../engine/testing.md#in-the-browser) |

## How it must stay

- **From the map to playing in under five seconds** if she presses through. A press during the sweep to hello skips hello, and the match
  comes behind the same sweep. "Again" goes straight to the match.
- **Back is always back.** Escape and the gamepad's back button go from hello to the map, and during the sweep they are not a press to hurry.
- **She is never told of something the game cannot do.** Country files name moves and gold stamps already. `moveCalled()` and `goldRule()`
  in `later.ts` answer with nothing until there is an entry, and then nothing is shown.
- **Winning always gives the stamp,** and losing takes nothing away. After a match of the tour comes the map, never Rematch.
- **A match of the tour can be watched again.** The numbers of the country are laid before the match is made, and a saved game keeps the
  settings of its start. A test plays one again after they have been put back.
- **How far she is goes through `progress.ts` only.** It has one set per name (`who`), for 085.
- What is in a file and does not exist (arena, team, captain) has something else in its place in the game. `tests/unit/tour.test.ts` is
  what finds it.

## A kind of match for each country

`match` in a country file is a [match type](../match/adding.md#a-match-type). Its `label` is beside Play on the map and under the name in hello, and the
captain says the rule in their one line. Without this all five were three minutes of one player and a keeper each, and by the fourth nothing was new.

| Country | Kind | What is different |
|---|---|---|
| Thailand | `warm-up` | A minute and a half |
| Japan | `first-to-five` | No clock, three a side, so there is somebody to pass to |
| USA | `hoop-party` | A hoop counts 3 and a long one 5 |
| Brazil | `goal-party` | A goal counts 3, three a side |
| Final | `four-a-side` | Four on each side |

A match takes two minutes or a little more, kick-offs included.

## Add a country

1. The team and its captain: [../ai/teams.md](../ai/teams.md) and [../character/](../character/README.md). The arena:
   [../arena/new-arena.md](../arena/new-arena.md).
2. `src/game/campaign/places/<flag>.ts`: copy `japan.ts`. The flag is 60 by 40, the picture 100 by 100 round the middle and also seen as a
   dark shape, so it needs a clear outline. The landmark stands on y 0 and is about 1.6 high.
3. `content/tour/<id>.json`: copy one. Give it a `match` that no other country has. `map` is where it is on a flat map of the world, 0 to 1 from the top left. Keep it well away from
   the others, or the landmarks touch. `shine` is 0 for a place in the sun. `shows.party` is what goes off after she won, one of
   [the parties](../match/endings.md) for a win, or nothing for fireworks. Take one that no other country has. `balloons`, `disco` and
   `ball-shower` work beside the passport. `sky-pictures` is hidden behind the captain, and in `knee-slide`, `giant-ball`, `bus` and `fans`
   people move about or need things that are not there.
4. Its id in `order` in `content/config/tour.json`. The passport has six places, one
   of them always empty, and twelve smaller ones when there are more countries. More than eleven do not fit.
5. `npx vitest run tour`, then look at the map, hello, won and lost with `at=<id>`, also at 1024x768.
6. How good they are: `skill` has only the numbers that differ from the kind of match and from the style with the same name as the country in
   `difficulty.json`. With a style they are only for the home team. Without one they go over the level, and her own friends change too, so give it one. Play at least 40 matches with the clumsy script (`tests/simulation/clumsy.ts`): `laySkill()`, `planCountry()` with
   `assist=0`, `start()`, and step it to the end, in a throwaway test as in [../engine/testing.md](../engine/testing.md#measure-instead-of-guessing).
   On 29 December, without quiet help, she won 37 of 40 in Thailand, 34 in Japan, 29 in the USA, 24 in Brazil and 16 in the final.
   Measure again after a change to `difficulty.json`, the simulation or a match type: each moves all of them.
7. More than four before the final need more places in `guests.groupsAt` in `tour.json`, or the last ones do not come to watch it.

## Add a team

1. An entry in `content/config/teams.json`: [../content/adding.md](../content/adding.md). `star` is the captain. `glow` lights their end.
2. A badge: `src/presentation/badges/<animal>.ts`, [../library/adding.md](../library/adding.md).
3. Five players in `content/characters/`, one of them a keeper, each told apart by hair and size and not only by colour:
   [../character/](../character/README.md).
4. `npx vitest run setup`, then `/?play&against=<id>&arena=<id>&mute`. Hers is blue, so not blue, and not too near the floor.

## Add a move or a gold stamp

1. A move: an entry in `MOVES` in `later.ts` with the id from the country file. The passport and the page after a win show its name.
   Call `progress.learnt(move)` where she has done it once.
2. A gold stamp: a rule in `GOLD_RULES`. It gets every event of the match and answers at the end. The map shows its words. The match has to
   hand its events over first: `play()` in `CampaignOptions` has `onExit` and `onOver` only. Then `progress.goldFor(country)`.

## Gotchas

**`laySkill()` changes the settings while a match lasts.** The computer reads its numbers live, and this way a saved game keeps them.
`clear()` in `campaign.ts` puts them back. A new way out of a match has to go through it. In the tuning panel, the level's sliders do nothing
to the home team for a number that the country gives.

**Scenery near the camera fails or bursts.** Some arenas hang their far scenery for the camera they are told about. With a camera inside
the pitch the size comes out below nothing. That is why hello and the page after a match pass `tour.skyFrom` to `createShowcase()`.

**Whoever stands behind the fence is a statue.** `scenery/guest.ts` makes one shape of somebody in one pose and lets it hop, because twelve real
players would be some four hundred draws. They cannot dance or wave. Any arena can have one, from the arena tool too.

**The captain goes wherever she does after a win.** Their party thinks that they are one of her team (`together()` in `after.ts`), or they would
stay on the ground when she is carried off by balloons, and their bubble would point at nothing.

**The bubble lies over the captain's body.** It is placed by eye for the cameras in `tour.after` and for the party `good-game`. Move a
camera and the bubble has to move too.

**With the cup there is no passport on the page after the match.** It and the bubble hid the captains who came to see it. The stamp lands on the next
page instead. `CAPTAINS` in `after.ts` has room for seven, the final's own first.

**`#menu .title button` puts every button in the row of the title.** Buttons in a corner need an id in their rule as well: see
`campaign.css`.
