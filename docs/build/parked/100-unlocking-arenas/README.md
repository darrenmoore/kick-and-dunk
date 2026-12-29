# 100 Unlocking arenas

> **Dropped by the owner on 29 December 2026.** No locks and no prices. Sunny Beach, further down, is still wanted: it goes with 110.

The first thing to spend coins on, and the locks that 110, 120 and 130 will use.

**At the end:** she opens Pick an arena, sees Sunny Beach with a padlock and a price, opens it with her coins, and
plays there.

Read first: `../../parked/README.md` (how locks work: all the rules are there), `docs/game/coins/`, `docs/game/arena/`,
`docs/game/match/`. Pictures: [pick-an-arena.png](../../parked/pictures/pick-an-arena.png),
[enough-coins.png](../../parked/pictures/enough-coins.png),
[not-enough-yet.png](../../parked/pictures/not-enough-yet.png),
[opened.png](../../parked/pictures/opened.png).

## Steps

**The locks**

- [ ] `content/config/shop.json`: the four prices by name, and a list of what is locked. Anything not on the list is
      free, so a new arena needs an entry only if it should be locked:

      ```json
      {
        "prices": { "little": 50, "medium": 100, "big": 200, "huge": 400 },
        "locked": {
          "arenas": {
            "sunny-beach": { "price": "medium", "says": "The ball stops in the sand. Throw it!" }
          }
        }
      }
      ```

- [ ] One function that says which of the four states a thing is in, for every screen to ask. No screen works it
      out for itself
- [ ] The two dialogs, "Open it!" and "Not yet", and the opening moment with "Play here now"
- [ ] What is opened is kept in that person's profile (085), with what it cost
- [ ] With two people, an arena is open if either has opened it. A locked one is opened by whoever presses it, with their
      coins, and the dialog shows their face. The mouse counts as Player 1
- [ ] `?open=all` in the address: everything is open for that visit, and nothing is saved
- [ ] The title screen shows a small "New!" when she can open something she could not before. Once, not every time

**The screen**

- [ ] Pick an arena, reached from Set Up Match (050). Every arena file is there by itself, free ones first, then by price
- [ ] A picture for each arena, taken from the game camera by a script and saved in `assets/`. A test finds an arena
      without one
- [ ] The arena picked last is remembered

**Sunny Beach**

- [ ] Sand: a new floor for the looks, with a low `bounce`, and a new number for floors, `drag`: how many times faster than
      usual a rolling ball slows down, 1 when left out. Follow "A field on an existing kind" in
      `docs/game/content/adding.md`. Start at 6, which stops a pass in about 8 m, so throwing beats rolling. Leave `grip`
      at 1: even at its limit of 2 a pass rolls 24 m, and it makes the players quicker as well
- [ ] Sea with moving waves, and beach huts: two new pieces of scenery. Palm trees, sky and crowd are there already
- [ ] Bright daytime `light`, with the players and ball still easy to pick out from the sand

**Afterwards**

- [ ] `docs/game/coins/`: how to lock something, and the four states. `docs/game/arena/new-arena.md`: add the picture and
      the price to the steps

## Left out

The other arenas (110). Giving things back for coins.

## Decisions

- Sunset City and Street Court stay free for ever.
- Sunny Beach comes with the locks, so that nothing she has played on is ever locked later.
- Match types and difficulty are never locked. Those are how to play, not prizes.
- The arena tool ignores locks: it is for making arenas. So does `?arena=` in the address, for checks.
- "About 3 matches" comes from her own last few matches, or from the measured average before she has any. Round up, and
  never below 1.
- **Nothing is taken out of the shop later.** If the game cannot find something she has opened, it still counts as hers
  and paid for, because it may only be missing for now.

## Done when

- [ ] Tests cover: the four states, too few coins opens nothing, mashing or holding a button opens nothing, and opening
      takes the coins once
- [ ] Tests cover: `?open=all` leaves the save as it was, and what one person opens is not opened for another
- [ ] A test checks that everything in `shop.json` exists and has a price from the list
- [ ] A browser test earns coins, opens Sunny Beach, plays there, reloads, and finds it still open
- [ ] It all works with only a gamepad
- [ ] Nobody has to explain the padlock to her (owner)
- [ ] The ball on sand is fun and not annoying (owner)
