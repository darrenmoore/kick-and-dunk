# How the screens look

For every menu, card and button: what they look like, how much goes on one screen, and how far apart things are. How the match itself feels is in
the `game-feel` skill. The owner said yes to these rules on 30 December 2026.

The player is eight and sits on a sofa in front of a TV with a controller. So one glance has to be enough: what is this, what do I press, and how do I
get out?

## 1. One way back

- **One button for it: the pink arrow, top left, with ○ or Esc on it.** The same place, size and word on every screen, also on a card over a page:
  `backButton()` puts itself there.
- **It goes one step back, always.** From a first page that is the title.
- **Nothing else closes a screen.** No Home, Done, Got it!, Map or Close.
- On a page that is only for looking, such as the passport, Back has the ring, so ✕ closes it as well.
- **Three have no Back:** the title, the pause card, where Carry on does the same as ○, and the page after a match, because the match is over.
- **Only Back has `data-back`,** which plays the sound of going back. The second half of a double click on it never counts, because on the page before,
  Back is in the same place.

## 2. How many buttons

Count everything she can press, except Back.

| How many | What to do |
|---|---|
| 1 | Yellow, bottom centre |
| 2 or 3 things to **do** | Under each other, yellow on top |
| 2 or 3 things to **choose** | Big cards in one row |
| 4 | Two by two for cards, one column for a menu |
| 5 or 6 | Two rows of three. **Six is the most** |
| 7 or more | Too many: take some away, or split it into pages or tabs |

- **One question on one screen.** When there is more to choose, ask the next thing on the next page. Practice first shows four groups, and then the
  lessons of one. All 18 things on one page fitted, and nobody wanted to look at it.
- **Collections may have more** (hair, hats, teams), because it is all one question. Twelve at once is the most, and more go on another page: right or down past
  the edge turns it, and it says "1 of 2".
- **Dressing up is the one page with other things round its collection,** eight at the most: turning, name, number, Surprise me!, Put back, Our team, Take away.
- **Tabs:** six at most, and L1 and R1 turn them. One opens as soon as the ring is on it, so no way from a card may lead to another tab: `mayGo` in
  `navigate.ts` says so.
- **Leave out what is seldom used.** A button is not free because there was room for it.
- **What cannot be undone or changes a lot is never beside the main button.** "Surprise me!" was next to PLAY, and was pressed by mistake.

## 3. Where things go

- **Title at the top, things to choose in the middle, the yellow button bottom centre.** Something extra goes top right, one or two at most.
- **After a match the two buttons are beside each other,** the only place where they are. Under each other they would lie over her shoes.
- **Only a column, a row or a grid.** Rows under each other have the same number of columns, or Down could go to either of two buttons.
- **Sliders and switches stand under each other,** six at most, because left and right move a slider: beside it she could go nowhere.
- **The ring starts** on yellow, or on what is picked now. Coming back, it is on what she pressed to leave, also on the title. It goes to the first thing in the page by
  itself, so Back is added last.
- **What left and right change has an arrow at each side,** and none at an end: the countries on the map, How to play, a page of hair. They are `wayOn()`, for the
  mouse. The ring never goes to them, because left and right do the same from where she is.
- **There is always a ring.** When what had it goes away, give it to something that is there: `keepingTheRing()` in Settings does.
- **Nothing over a face.** Not words, scores, bubbles or buttons. She jumps and dances, so look at more than one moment.
- **Things that belong together are close, and others are not.** A coach's bubble is by the coach and well away from Back.
- Nothing has to be scrolled at 1280 by 720.

| At 1280 by 720 | Pixels |
|---|---|
| Between two buttons | 16 at least, 24 is better |
| Between yellow and anything else | 24 |
| Between two groups | 48 |
| From anything to press to the edge | 36, because some TVs cut the edges off |
| Yellow button, height | 80 |
| Any other button, height | 56 |
| Text | 18 at least. Smaller cannot be read from the sofa |

What is chosen is drawn bigger with a ring round it, and may not reach its neighbour. This went wrong on nearly every screen.

## 4. A colour means one thing

| Looks like | Means | Never for |
|---|---|---|
| **Solid yellow** | Go on. One on a screen, the biggest | Closing, or what is picked |
| **Solid pink** | Back | Anything else |
| **Purple** | Everything else to press, clearly smaller | |
| **Dark blue card** | Something to choose or open | |
| **Yellow edge and a tick** | This is picked, or on | |
| **White ring, a bit bigger** | You are here | |
| **Team and player colours** | Whose it is | Buttons |

- **Everything that was on in Settings was solid yellow as well,** and Done could not be found. The one exception is a lesson or group that comes next,
  because that *is* the main button of its page.
- **The ring says where she is, the tick says what is picked.** They are two things, and both can be on the same button.
- **Never colour alone.** There is always a tick, a ring, a picture or a word as well.
- **What cannot be used yet is not only grey.** It has a lock or says what is missing, as "Taken" does on a team the other person has and "Calmer picture
  is on" at Camera, or it is not there.
- **Style the ring with `:is(:focus, [data-chosen])`.** `:focus` alone does not match while the browser window is not the active one, and a controller
  works then as well. `navigate.ts` puts the attribute on.

## 5. Words

- **One word for one thing, everywhere:** Play, Next, Again, Back, More, Carry on.
- **A button says what happens:** "Show me!", not "Yes, show me!".
- **Always a picture and a word.** No button with only a picture, except arrows.
- **One or two words on a button, one short line on a card.** Cards beside each other say equally much: one with three lines beside cards with one looks
  like a mistake.
- Words for an eight-year-old, and what it is *for*: "Get past somebody", not "Evasion moves".
- Never the name of a key in a text. Ask `capFor()` or `createLiveCaps()`, so that it is ✕ or ○ for somebody with that controller.
- **Every title has the same gold letters.** Give the heading the class `dialog-title`, and no colour or font of its own. A page has the big size, 61
  pixels at 1280 by 720. A card to pick from has 46, and Well done 79: they set `--dialog-title`. A long one takes more lines, so look at the longest.

## 6. Asking "are you sure?"

- **Only when something she made would be lost,** such as a team in Teams. Then keeping it is the yellow button. Everything else just happens.
- Better than asking is a way to undo it, as "Put back" does after "Surprise me!".

## 7. Every press answers

- **A sound and a movement at once.** One sound for moving, one for choosing, one for back.
- **Left and right on a slider, and L1 and R1 on tabs, are a sound too.** A press towards nothing is silent.
- **A page inside a page is there in about 0.2 seconds.** The big wipe is only for going to another place: the title, a match, the map. From the title
  it begins while they are still jumping: `cheerMs` in `showcase.json`, and the two times in `wipe.ts`.
- **Nothing goes on by itself** while there is something to press.

## Check it

1. `npx playwright test buttons`: gaps, edges, heights, the size of the words, whether they fit on their card, one Back in its place, one yellow,
   not too many, and whether the arrow keys get to everything. `PICTURES=temp/screenshots/before` in front of it keeps a picture of every page, to lay beside
   those of after a change. A new page goes in its `PAGES`. Say `isCollection` only for a real one.
2. Look at a picture at 1280 by 720, 1024 by 768 and 1920 by 1080, with the longest name there is, once it has stopped moving.
3. Go through it with only a controller, or the arrow keys, Enter and Escape: the test finds what cannot be reached, and not what feels odd.
4. Look away and back again. Is it plain in one second what to press?

## Where it is made

| For | Open |
|---|---|
| **All pieces, in each of their states** | `/tools/library/#menus` |
| Every colour, by what it is for | `src/game/menus/pieces/colors.css`. The tools have the same ones |
| Titles, yellow, purple, Back, the ring, cards | `src/game/menus/pieces/pieces.css`. Its sizes are in `--u`, a hundredth of the picture's width |
| A button with a picture | `pictureButton()` in `src/game/menus/pieces/button.ts`, with `yellow` or `purple` |
| The arrows beside something that left and right change | `wayOn()` in the same file |
| A button with the badge of a team | `badgeButton()` in the same file |
| Tabs, also one for each of two people | `tabButton()` and `markOpen()` in `src/game/menus/pieces/tabs.ts` |
| Something to learn, with her stars, and a group of them | `src/game/menus/pieces/lesson_card.ts` |
| What a key does | `keyCard()` in `src/game/menus/pieces/key_card.ts` |
| A name to type, a number to go through | `name_box.ts` and `number_box.ts` in `src/game/menus/pieces/` |
| The pictures | `src/game/menus/pieces/icons.ts` |
| Back | `backButton()` in `src/game/menus/pieces/back.ts` |
| A page with one question | `questionPage()` in `src/game/menus/pieces/page.ts` |
| A card over a page, with Back in the corner | `overPage()` in the same file |
| One question with two answers | `openAsk()` in `src/game/menus/pieces/ask.ts` |
| All there is to pick from, on one card | `openChoices()` in `src/game/menus/pieces/choices.ts` |
| Big pages over a 3D picture, where 1em is `--u` | `src/game/menus/title.css` |
| Something that is on or off, a slider, or a row with choices behind it | `src/game/menus/pieces/rows.ts` |
| Settings and its pages | `src/game/menus/settings/` |
| The font, and what is under every menu | `src/game/menus/menus.css` |
| Moving about with a controller or keys | `src/game/menus/navigate.ts` |

Use these before making another. A page with its own kind of button is one more thing to learn.

**A page makes no button and no colour of its own.** `tests/unit/menu-pieces.test.ts` fails when it does. A drawing, such as the passport, has its own colours,
and is in the list there with the reason.

**A new piece:** one file in `pieces/` with a function that gives back an element, and its CSS beside it, starting with its own class and never with the
name of a page. A page only says where it goes. Then add it to `tools/pieces/list.ts` and `main.ts`, with the longest name as one of its states: on
30 December that showed a name running out of its card, which no page had shown.
