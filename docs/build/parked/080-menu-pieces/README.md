# 080 Menu pieces

> **Partly in use.** Buttons, cards, Back and the tick are made in [033](../../active/033-arcade-screen/README.md), and tabs in [036](../../active/036-my-player/README.md). Coins, prices and padlocks were dropped on 29 December 2026. What is left here is moving every other menu over.

One set of good-looking buttons, cards, locks and dialogs that every menu is made from.

**At the end:** the menus look like the pictures, and `/tools/library/` has a Menus tab with every piece in it.

Read first: `../../parked/README.md` (how locks work), `docs/game/library/`, and `src/game/menus/`.

## Pictures

| Picture | Shows |
|---|---|
| [pieces.png](../../parked/pictures/pieces.png) | Buttons, Back, coins, little pictures, and the four kinds of card |
| [title.png](../../parked/pictures/title.png), [who-is-playing.png](../../parked/pictures/who-is-playing.png), [two-players.png](../../parked/pictures/two-players.png), [new-player.png](../../parked/pictures/new-player.png) | Who is playing (085) |
| [pick-an-arena.png](../../parked/pictures/pick-an-arena.png) | A whole screen: Back, title, purse, cards, the yellow button |
| [enough-coins.png](../../parked/pictures/enough-coins.png), [not-enough-yet.png](../../parked/pictures/not-enough-yet.png) | The two lock dialogs |
| [opened.png](../../parked/pictures/opened.png) | The moment something opens |
| [after-a-match.png](../../parked/pictures/after-a-match.png), [after-two-players.png](../../parked/pictures/after-two-players.png) | Coins on the winning screen (090) |
| [my-player.png](../../parked/pictures/my-player.png), [my-moves.png](../../parked/pictures/my-moves.png) | 120 and 130 |
| [arena-ideas.png](../../parked/pictures/arena-ideas.png) | The five new arenas (100, 110) |

They come from `docs/build/parked/mockup/mockup.html`, which opens straight from the disk. Copy shapes, colours and
icons out of it, but it is a drawing, not game code: no keyboard, gamepad, sound or movement. New arenas and hats in
it are sketches. Sunset City, Street Court and the players are pictures of the real ones.

## Made for a controller

The owner's test for every screen: imagine holding a PlayStation controller.

- **Buttons go one under the other,** the likeliest on top in yellow, the rest under it, smaller and dark. Never two
  side by side. Up and down is all she needs.
- **There is one way back:** the pink arrow, top left, on every screen and dialog, and the ○ button does the same. So no
  dialog has "Not now", "Cancel" or "Close".
- **Pictures of buttons match what she used last:** ✕ and ○ on a controller, Enter and Esc on the keys. `input.lastUsed()`
  knows which.
- Only grids of cards, tabs and faces go sideways.

## What we have already

| Have | Where | Use it for |
|---|---|---|
| Yellow and dark buttons, blue focus ring, purple evening | `src/game/menus/menus.css` | The start of the set |
| Moving round a menu by mouse, keys and gamepad, with sounds | `src/game/menus/navigate.ts` | Every screen and dialog, with the changes below |
| A card over the game | `src/game/hud/pause_card.ts` | The first dialog to change over. Its CSS is a second copy of the buttons |
| Comic-book letters, gold, ice and white | `createLettering()` in `src/presentation/library/lettering.ts` | Titles, "New arena!" |
| Exo 2, the slanted heavy font | `assets/fonts/` | Titles, names, numbers. Sentences stay in the plain font, which is easier to read |
| Pictures of a player's head | `src/presentation/characters/portrait.ts` | Faces (085), cards for hats and hair (120) |
| A turntable with a real player | `tools/shared/stand.ts` | My player, My moves |
| Confetti, score burst, fireworks | `src/presentation/effects/` | The moment something opens |
| Menu sounds, coin sound, sparkle | `content/audio/`: `menu-*`, `combo` (its Coins choice), `hype-full` | Pressing, counting, opening |

Missing: coin, padlock, price, cards, Back, the tick, tabs, a dialog, and icons.

## Steps

- [ ] A folder for the pieces, `src/game/menus/pieces/`: a function each that returns an element, and one CSS file
- [ ] Buttons, yellow and dark, and the stack they stand in
- [ ] Back: the pink comic arrow, with ○ or Esc on its corner. It leans left a little when the ring or mouse is on it
- [ ] Icons drawn in SVG: coin, padlock shut and open, tick, play, again, home, shirt, plus, and the controller's buttons
- [ ] A face in a circle, the purse beside it, and a price
- [ ] The card in its four states, plus "New!". The tick lands with a bounce when she picks something
- [ ] The dialog: title plate, picture, one sentence, one yellow button, and Back. It knows nothing about coins
- [ ] In `navigate.ts`:
  - A menu can be told where the ring starts: the yellow button in a dialog, and the same card when the dialog closes.
    Today it is always the first choice, which would be Back
  - Left and right move the cursor in a text box. Today that throws an error
  - The mouse going onto a card puts the ring there without scrolling the page under it
- [ ] Tabs, with L1 and R1 as well: two new entries in `menuButtons` in `controls.json`
- [ ] A grid of cards that scrolls by itself to the one in focus. When there is more below, the next row shows half, and
      there is a scroll bar, so she can see it goes on
- [ ] The opening moment: the lock shakes, springs open, a burst, then the picture bright and big
- [ ] A Menus tab in `/tools/library/`: a new `Shelf`, as "A new tab" in `docs/game/library/adding.md` says
- [ ] Move the front page, Controls, the pause card and 029's screens over, and delete the CSS they no longer need
- [ ] `docs/game/library/`: what pieces there are, when to use which, how to add one. Gotchas

## Left out

Coins that count for anything, and any new screen. Those come in 085 to 130.

## Decisions

- **One yellow button on a screen:** the thing most likely to be next. In a grid, "Open it!" on a card is yellow too,
  because it is the good news on that screen.
- Yellow edge and tick: picked. Blue ring: where the keys or gamepad are. Keep the two apart, because she will see
  both at once.
- The padlock goes in the corner where the tick goes. In the middle, it hid the hat she would be opening.
- Buttons are at least 60 pixels high at 1280 by 800, and text at least 18.
- Moving things follow `docs/game/library/adding.md`: only `transform` and `opacity`, and a calm version for reduced
  motion. The wobbling lock moves about once every three seconds, or a full screen of them is tiring.
- The drawing uses `filter: drop-shadow` in a few places. On anything that moves, use a second shape instead.

## Done when

- [ ] Every piece is on the Menus tab, in each of its states, with the longest name we have
- [ ] Every screen can be used from start to finish with only the mouse, only the keys, and only a gamepad. Typing a name
      is the one thing that needs the keys (085)
- [ ] No button style is written twice in the CSS
- [ ] It fits at 1280 by 720 and 1920 by 1080 with nothing cut off
- [ ] It looks as good as the pictures (owner)
- [ ] She is shown a locked card and can say what it is and how to open it, without help (owner)
