# 033 Arcade screen

> **Built, and closed on 29 December.** What is not ticked here is a check, and is ticked in [qa-1](../../active/qa-1/README.md) instead.

The screen where she sets up a match, made again: big cards that say what they are, over the whole screen.

**At the end:** somebody who has never seen it knows what every button is for, from the sofa, and starts the match they wanted.

It needs 032, for the size of the pitch. Read first: `docs/game/match/arcade.md`, `docs/game/showcase/`, and `src/game/arcade/screen.ts`.

## What is wrong now

The owner, 29 December: use more of the screen, and a bit of text so that we know what things are.

- **Five round pictures without a word.** A flame, a stopwatch, a dragon: nothing says that they are how hard, what kind of match and against whom.
  The words are in the code already ("You", "Against", "Where", "Match", "How hard"), but only for people who use a screen reader.
- **They are small and squeezed together:** 85 pixels each on a picture of 1280 by 720, in a strip less than half as wide as the screen.
- **What can be picked has no names either.** Only the one that is chosen has, so she has to go through all seven kinds of match to read them.
- **The row of choices covers the players,** who are the nicest thing on the screen.

## The new screen

The two stars stay big at the sides, with their own cards under them. Everything about the match is in the middle.

```text
┌──────────────────────────────────────────────────────────────────┐
│ ⌂ Home                  FLASH  VS  RED                           │
│                                                                  │
│                 ┌─ WHERE ───────┐ ┌─ MATCH ───────┐              │
│                 │  (picture)    │ │  (picture)    │              │
│    (Flash)      │  Sunset City  │ │  Quick Match  │     (Ruby)   │
│                 │               │ │  3 minutes    │              │
│                 └───────────────┘ └───────────────┘              │
│                 ┌─ PITCH SIZE ──┐ ┌─ HOW HARD ────┐              │
│  ┌─ YOU ─────┐  │  Normal       │ │  Easy         │ ┌─ AGAINST ─┐│
│  │ Flash     │  └───────────────┘ └───────────────┘ │ Red       ││
│  └───────────┘                                      └───────────┘│
│                 [  ▶  PLAY  ]   [ Surprise me! ]                 │
└──────────────────────────────────────────────────────────────────┘
```

**Every card has three things:** what it is, a picture, and what is chosen now. Never a picture alone.

**Pressing a card opens its choices over the whole middle,** large, each with its picture and its name, and a short line where that helps:

```text
┌──────────────────────────────────────────────────────────────────┐
│ ← Back               WHAT KIND OF MATCH?                         │
│                                                                  │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────┐ │
│  │  (picture)   │ │  (picture)   │ │  (picture)   │ │          │ │
│  │ Quick Match ✓│ │  Big Match   │ │First to Five │ │   ...    │ │
│  │ 3 minutes.   │ │ Two halves,  │ │  No clock.   │ │          │ │
│  │ 2 a side     │ │ 5 a side     │ │  3 a side    │ │          │ │
│  └──────────────┘ └──────────────┘ └──────────────┘ └──────────┘ │
└──────────────────────────────────────────────────────────────────┘
```

| Card | Its question | The line under a choice |
|---|---|---|
| You | Who are you? | Her number |
| Against | Who do you play? | How they play: "They love hoops!", from `difficulty.says` |
| Where | Where do you play? | None: the picture and the name say it |
| Match | What kind of match? | The `blurb` in `match-types.json`, and how many a side |
| Pitch size | How big is the pitch? | "Quick and silly" and so on, from 032 |
| How hard | How good are they? | One each for easy, medium and hard, such as "They are still learning" |

## What has to stay

- **PLAY is chosen already.** The same button twice plays the last match again.
- **The place behind changes** with whatever the ring is on, and the players drop in. That is the fun of it.
- **Everything comes from the lists.** A new arena or match type is there by itself, now with its words too.
- Surprise me and its reels. Room for one more card above You, Our team (034), and for a second person (search for `100:` in `src/game/arcade/`).
- All of it works with only the keys, only a gamepad and only the mouse.

## Rules for it

- **Readable on the TV:** at 1280 by 720, no words under 18 pixels, names 24 or more, and cards at least 60 high.
- **Few words.** A card has a name and one line of about five words. No paragraphs.
- Up, down, left and right go to the card that is there on the screen. Back closes the choices first, and then goes home.
- Yellow edge and tick: picked. White ring: where she is. Never the same look for both, and never by colour alone.
- **The buttons and cards are made to be used again,** by 034, 036 and 085: a function each in `src/game/menus/pieces/`, and one CSS file.
  Shapes and colours are in [pieces.png](../../parked/pictures/pieces.png), and more about each in `../../parked/080-menu-pieces/`. No coins, prices or
  padlocks. The other menus stay as they are for now.

## Where we are

29 December: built. The owner was out and asked for as much as possible, so the pictures were **not** shown before going on. That is the first
thing to do: look at the screen together, on the TV.

- **The ring only looks, and a press keeps.** Before, looking was choosing. Back now goes back to what it was.
- After a press the ring is on the card again, and not on PLAY, so that several things can be changed one after another.
- The marketing films (`tools/video/shots.mjs`, shot `pick`) use the old row of cards, `.shelf button.card`, which is gone.

## Steps

- [ ] A picture of the new screen and of one open card, from the real game, at 1280 by 720. **Show the owner before going on**
- [x] The words: question and line for each part, in the lists they belong to
- [x] The pieces: a button, yellow and dark, the pink Back, a card with its picked and ringed looks, and a grid of them
- [x] The six cards, and moving between them
- [x] The choices over the middle, the largest that fit: 3 sizes, 6 arenas and 7 kinds of match all have to look right
- [x] Surprise me lands on the new cards
- [x] One short line under Campaign, Arcade and Practice on the title, in the same style: "Travel the world", "Any match you like", "Learn the moves"
- [ ] Low, Calm, 1024 by 768, 1280 by 720, 1920 by 1080, and the longest names we have
- [x] `tests/e2e/arcade.spec.ts` for the new way round
- [x] `docs/game/match/arcade.md`: how the screen works now, and how to add a card. `docs/game/library/`: the pieces, and when to use which

## Left out

Choosing the length and the number of players on their own: the kind of match still says both. Joining with two people (100).

## Done when

- [x] Everything that can be chosen has its name in sight, without pressing anything
- [x] The browser tests set up a match with only the keys and with only a gamepad
- [ ] Nothing is cut off or on top of something else, at each of those sizes
- [ ] The owner knows what everything is, on the TV (owner)
- [ ] She finds a big pitch and the arena she wants without help (owner)
