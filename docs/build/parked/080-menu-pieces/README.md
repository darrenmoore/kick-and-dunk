# 080 Menu pieces

> **Partly in use.** Buttons, cards, Back and the tick are made in [033](../../done/033-arcade-screen/README.md), and tabs in [036](../../done/036-my-player/README.md). What is left here is moving every other menu over.

One set of good-looking buttons, cards and dialogs that every menu is made from.

**At the end:** the menus look like the pictures, and `/tools/library/` has a Menus tab with every piece in it.

Read first: `docs/game/style/`, `docs/game/library/`, and `src/game/menus/`.

## Pictures

| Picture | Shows |
|---|---|
| [pieces.png](../../parked/pictures/pieces.png) | Buttons, Back, little pictures and cards |
| [title.png](../../parked/pictures/title.png), [who-is-playing.png](../../parked/pictures/who-is-playing.png), [two-players.png](../../parked/pictures/two-players.png), [new-player.png](../../parked/pictures/new-player.png) | Who is playing (085) |
| [my-player.png](../../parked/pictures/my-player.png) | My player (036) |
| [arena-ideas.png](../../parked/pictures/arena-ideas.png) | The five new arenas (110) |

Leave out the coins, prices and padlocks in them. They come from `docs/build/parked/mockup/mockup.html`, which opens straight from the disk. Copy shapes, colours and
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
| Comic-book letters, gold, ice and white | `createLettering()` in `src/presentation/library/lettering.ts` | Titles |
| Exo 2, the slanted heavy font | `assets/fonts/` | Titles, names, numbers. Sentences stay in the plain font, which is easier to read |
| Pictures of a player's head | `src/presentation/characters/portrait.ts` | Faces (085), cards for hats and hair (036) |
| A turntable with a real player | `tools/shared/stand.ts` | My player |
| Menu sounds | `content/audio/`: `menu-*` | Pressing |

Missing: a dialog, and icons.

## Steps

- [ ] A folder for the pieces, `src/game/menus/pieces/`: a function each that returns an element, and one CSS file
- [ ] Buttons, yellow and dark, and the stack they stand in
- [ ] Back: the pink comic arrow, with ○ or Esc on its corner. It leans left a little when the ring or mouse is on it
- [ ] Icons drawn in SVG: tick, play, again, home, shirt, plus, and the controller's buttons
- [ ] A face in a circle
- [ ] The card, picked and not picked. The tick lands with a bounce when she picks something
- [ ] The dialog: title plate, picture, one sentence, one yellow button, and Back
- [ ] In `navigate.ts`:
  - A menu can be told where the ring starts: the yellow button in a dialog, and the same card when the dialog closes.
    Today it is always the first choice, which would be Back
  - Left and right move the cursor in a text box. Today that throws an error
  - The mouse going onto a card puts the ring there without scrolling the page under it
- [ ] Tabs, with L1 and R1 as well: two new entries in `menuButtons` in `controls.json`
- [ ] A grid of cards that scrolls by itself to the one in focus. When there is more below, the next row shows half, and
      there is a scroll bar, so she can see it goes on
- [ ] A Menus tab in `/tools/library/`: a new `Shelf`, as "A new tab" in `docs/game/library/adding.md` says
- [ ] Move the front page, Controls, the pause card and 029's screens over, and delete the CSS they no longer need
- [ ] `docs/game/library/`: what pieces there are, when to use which, how to add one. Gotchas

## Left out

Coins, prices and locks. Any new screen.

## Decisions

- **One yellow button on a screen:** the thing most likely to be next.
- Yellow edge and tick: picked. Blue ring: where the keys or gamepad are. Keep the two apart, because she will see
  both at once.
- Buttons are at least 60 pixels high at 1280 by 800, and text at least 18.
- Moving things follow `docs/game/library/adding.md`: only `transform` and `opacity`, and a calm version for reduced
  motion.
- The drawing uses `filter: drop-shadow` in a few places. On anything that moves, use a second shape instead.

## Done when

- [ ] Every piece is on the Menus tab, in each of its states, with the longest name we have
- [ ] Every screen can be used from start to finish with only the mouse, only the keys, and only a gamepad. Typing a name
      is the one thing that needs the keys (085)
- [ ] No button style is written twice in the CSS
- [ ] It fits at 1280 by 720 and 1920 by 1080 with nothing cut off
- [ ] It looks as good as the pictures (owner)
