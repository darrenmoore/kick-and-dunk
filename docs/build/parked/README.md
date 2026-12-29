# Parked

Ideas that wait until the main game is there. The owner decides when a folder moves to `../active/`. The pictures and the mock-up stay here when
one does.

**On 29 December 2026 the owner dropped coins, locks and swapping moves.** Everything in the game is open from the start. The files are kept, each
with a note at the top.

| Folder | What it is | Now |
|---|---|---|
| [080-menu-pieces](080-menu-pieces/README.md) | One set of good-looking buttons, cards and dialogs | Partly made in 033 and 036. The rest waits |
| [110-more-arenas](110-more-arenas/README.md) | Penguin Rink, Candy Court, Dino Volcano and Moon Base, and Sunny Beach from 100 | Waits |
| [140-more-countries](140-more-countries/README.md) | More stops for the campaign: Portugal, the UK, France, Italy and others | Waits. Needs 065 |
| [090-coins](090-coins/README.md) | Coins for playing | Dropped |
| [100-unlocking-arenas](100-unlocking-arenas/README.md) | Locks and prices | Dropped, except for Sunny Beach |
| [130-more-moves](130-more-moves/README.md) | Eight more moves and goal dances, chosen on a My moves screen | Dropped |
| [120-my-player](120-my-player/README.md) | Dressing her own player, with prices | Moved: 036-my-player in `active/` |

085-who-is-playing is in `active/` too.

[pictures/](pictures/) shows how it should look, drawn by [mockup/mockup.html](mockup/mockup.html). Leave out the coins, prices and padlocks in them.

# Dropped: coins and locks

How they were going to work, from here to the end of the page. Only for if the owner changes their mind.

## This changes an earlier decision

029 and 050 say no coins, gems, levels or shop: "nothing to grind for or run out of". The owner has since asked for
coins, so from 090 on there are coins. What the old decision protected still counts:

- **Only coins.** No gems, levels, energy, or a second kind of anything.
- **Coins only go up by playing and down by opening something.** Losing a match still earns some. Nothing she has
  is ever taken away.
- **What you see is what you get.** No surprise boxes, no prizes by luck, no daily rewards, nothing that runs out
  of time. Nothing ever costs real money.
- **She never needs to open anything to have fun or to win.** Opened things are different, not stronger.
- **Nothing she has already used ever gets a lock.** Everything in the game before 100 stays free. Only new things
  arrive locked, on the day they are added.

## How locks work, everywhere

One rule for arenas, clothes and moves, so that she learns it once: **a padlock and a price. Enough coins opens
it.** There is no other way to open anything, so there is nothing else to explain.

Each thing is a card in one of four states:

| State | What she sees | What pressing it does |
|---|---|---|
| Picked | Yellow edge and a gold tick on a comic "pow" | Nothing more to do |
| Hers | Bright, "Yours" | Picks it |
| Locked, enough coins | Bright, a padlock that wobbles, a yellow "Open it!" with the price | The dialog, with a big yellow "Open it!" |
| Locked, not yet | A little darker, a padlock and the price | The dialog: how many more coins, about how many matches, and "Play a match" |

- **A locked thing always answers.** Never a dead or grey button, never a buzzer, never "you can't".
- **She always sees what it is.** The padlock sits in the corner, off the picture. No question marks or shadows.
- **Pictures and numbers first.** It has to make sense to somebody who skips the words. One short sentence says what
  is fun about it.
- **Never by colour alone.** The padlock and the tick are shapes.
- **She can try first** wherever that is easy: put any hat on, do any move on the practice pitch.
- **Opening takes two presses:** the card, then "Open it!". That button only works once nothing has been pressed for
  half a second, and holding a button never counts, so mashing cannot spend her coins. Back always works.
- **Nothing to save up for.** No goals to choose and no bars filling up. The owner found them odd: the price is enough.

## Prices

Four prices, so that they are easy to compare: 50, 100, 200 and 400. A match earns about 75 on average, which is a
guess until 090 has measured it.

| | Things to open | Coins |
|---|---|---|
| Arenas (100, 110) | 5 | 1,300 |
| Things to wear (120) | 12 | 1,600 |
| Moves (130) | 8 | 1,700 |
| Goal dances (130) | 5 | 300 |
| All of it | 30 | 4,900 |

That is something new every two matches or so, and about 65 matches for everything. If it feels slow, make the
prices lower, not the matches longer.

## For the owner to decide

Each has a default, so nothing waits for an answer.

- **Coins for each person, or one purse for the family?** Default: each person has their own coins and opens their own
  things. With two people playing, an arena that one of them has opened is open for both.
- **A way for grown-ups to open everything?** Default: yes, only by typing `?open=all` in the address. It opens
  everything for that visit and does not touch what anybody has saved.
