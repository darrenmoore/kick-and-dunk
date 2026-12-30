# How the screens look

For every menu, card and button: what they look like, how much goes on one screen, and how far apart things are. How the match itself feels is in
the `game-feel` skill.

The player is eight and sits on a sofa in front of a TV with a controller. So one glance has to be enough: what is this, and what do I press?

## Few things on one screen

- **One question on one screen.** When there is more to choose, ask the next thing on the next page. Practice first shows four groups, and then the
  lessons of one. All 18 things on one page fitted, and nobody wanted to look at it.
- **About six things to press**, not counting the way back. Things to look through, such as hats or arenas, can be more, because all of them answer one question.
- **Leave out what is seldom used.** A button is not free because there was room for it.
- **What cannot be undone or changes a lot is never beside the main button.** "Surprise me!" was next to PLAY, and was pressed by mistake.

## Buttons

| Kind | Looks like | How many |
|---|---|---|
| **Main**: takes her on | Solid yellow, dark words, the biggest | One on a screen, chosen already when it opens |
| **Second**: something else she may want | Purple, light edge, clearly smaller | One or two, or a row of three |
| **Card**: opens or picks something | Dark blue, with a picture and a name | |
| **Picked or on** | A yellow edge and a tick, never solid yellow | |
| **Way back** | Top left: Home on a first page, the pink arrow on a page inside it. The title has no way back, so who is playing is there | One |

- **Solid yellow means "press this to go on"**, and nothing else. In Settings everything that was on was solid yellow as well, and Done could not be found.
  The one exception is a lesson or group that comes next, because that *is* the main button of its page.
- **The ring says where she is, the tick says what is picked.** They are two things, and both can be on the same button.
- **Style the ring with `:is(:focus, [data-chosen])`.** `:focus` alone does not match while the browser window is not the active one, and a controller works then
  as well. `navigate.ts` puts the attribute on.
- **Only a way back has `data-back`,** which plays the sound of going back. Done and "Got it!" say yes, so they are ordinary buttons.
- **At least 16 pixels between two buttons at 1280 by 720, and better 24.** Between the main button and the next one always 24 or more. What is
  chosen is drawn bigger with a ring round it, and may not reach its neighbour. This went wrong on nearly every screen, so
  `tests/e2e/buttons.spec.ts` measures it. A new page goes in its list.
- **Main and second go under each other**, in the middle at the bottom. On the pause card the way out comes last, by itself and small, with the row of
  second buttons between it and Carry on.
- **One word or two**, and a picture where it helps: "Rematch", "Back to Arcade".

## Words

- **Every dialog has the same big gold title**: Settings, Having a rest, Well done. Give its heading the class `dialog-title`, and no size, colour or
  font of its own. It is about 62 pixels at 1280 by 720. A long one takes more lines, so look at the longest.
- **At least 18 pixels at 1280 by 720.** Smaller cannot be read from the sofa.
- **Cards beside each other say equally much.** One name and at most one short line each. A card with three lines beside cards with one looks like a mistake.
- Words for an eight-year-old, and what it is *for*: "Get past somebody", not "Evasion moves".
- Never the name of a key in a text. Ask `capFor()` or `createLiveCaps()`, so that it is ✕ or ○ for somebody with that controller.

## Where things go

- **Nothing over a face.** Not words, scores, bubbles or buttons. She jumps and dances, so look at more than one moment.
- **Read at the top, press at the bottom.** The score or the title is at the top, the buttons at the bottom, and the players in between.
- **Things that belong together are close, and others are not.** A coach's bubble is by the coach and well away from Home.
- **Nothing touches the edge**, and the main button is at least 36 px above the bottom at 1280 by 720. Nothing has to be scrolled at 1280 by 720.

## Check it

1. `npx playwright test buttons`: gaps, and whether every button is inside the picture.
2. Look at a picture at 1280 by 720, 1024 by 768 and 1920 by 1080, with the longest name there is, once it has stopped moving.
3. Go through it with only a controller, or the arrow keys, Enter and Escape.
4. Look away and back again. Is it plain in one second what to press?

## Where it is made

| For | Open |
|---|---|
| Plain buttons, main, picked, the ring | `src/game/menus/menus.css` |
| The title of every dialog | `.dialog-title` in `src/game/menus/menus.css` |
| Cards, the choices of a card, the pink arrow | `src/game/menus/pieces/` |
| Big pages over a 3D picture, where 1em is a hundredth of the width | `src/game/menus/title.css` |
| Home and the other small ones in a corner | `.corner` in `src/game/campaign/campaign.css` |
| A button with a picture, and the pictures | `buttons.ts` and `icons.ts` in `src/game/campaign/` |
| A page with one question, big cards, yes or no | `questionPage()` and `openYesNo()` in `src/game/menus/pieces/` |
| Moving about with a controller or keys | `src/game/menus/navigate.ts` |

Use these before making another. A page with its own kind of button is one more thing to learn.
