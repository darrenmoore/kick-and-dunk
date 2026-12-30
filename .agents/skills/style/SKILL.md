---
name: style
description: How Kick & Dunk's menus, cards and buttons should look, with gaps, sizes, colours, wording and how much goes on one screen. Use before making or changing any menu, button, card, settings page, end screen or text on the screen, and when checking whether a screen looks right.
---

# /style

All the rules, with the reasons, are in `docs/game/style/README.md`. Read it before you change a screen. These are the ones that go wrong most:

| Do | Don't |
|---|---|
| One question on a screen, six things to press at the most, and the next on the next page | Fit everything on one page because there is room |
| One way out: the pink Back, top left, from `backButton()` | Home, Done, Close or Map as a way out |
| One solid yellow button: the one that takes her on | Yellow for what is picked or switched on. That gets a yellow edge and a tick |
| At 1280 by 720: 16 pixels between buttons, 24 round the main one, 36 to the edge, yellow 80 high and others 56 | Buttons that touch, or lie at the edge of the TV |
| Purple for everything else to press | Pink for anything but Back |
| Main button and second button under each other, the second clearly smaller | Something risky beside the main button |
| The word that is used everywhere: Play, Next, Again, Back, More | A new word for the same thing, or "Yes" and "No" |
| Cards beside each other with equally much text | One card with three lines beside cards with one |
| Words at the top, buttons at the bottom, players in between | Anything over a face |
| Text of 18 pixels or more at 1280 by 720 | Small print to make it fit |
| The buttons and cards that are there already | A new kind of button for one page |

## Steps

1. Say in one sentence what the screen asks her. Two sentences are two screens.
2. Write down everything on it, and take away whatever she would not miss.
3. Build it from `src/game/menus/pieces/` and the classes named in the style page.
4. Add the page to `PAGES` in `tests/e2e/buttons.spec.ts`, and run `npx playwright test buttons`. When it complains, change the screen and not the test.
5. Take pictures at 1280 by 720 and 1024 by 768 and **look at them**, after everything has stopped moving. The test cannot see a covered face.
6. When the owner says something about how a screen looks that is true of others as well, put it in `docs/game/style/README.md` and look for it on
   the other screens too.
