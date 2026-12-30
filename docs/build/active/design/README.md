# Design

Go through every screen once, and make them all follow the same few rules.

**At the end:** she can pick up the controller on any screen and know in one second what to press, and how to get out.

The rules below are proposals until the owner says yes. Then they move into `docs/game/style/README.md`, which stays the only place for
rules, and this file keeps only the review. 085 and 086 are finished, so nothing else holds it up.

## What we take from others

| From | What they do | What we do with it |
|---|---|---|
| Nintendo, Switch menus [1][2] | Two aims: **understood at once**, and **fast and light** | The test for every screen |
| Nintendo [1][2] | Buttons only in one row, in a grid, or in groups by kind, so everybody can guess where the cursor goes | Rule 3 |
| Nintendo [2] | About three of one kind in a group | Rule 2 |
| Nintendo [1][2] | The button says what it does, never "Yes" or "No" | Rule 5 |
| Nintendo [1][2] | No "Are you sure?" about what somebody just chose | Rule 6 |
| Nintendo [1][2] | The same kind of thing always has the same look and the same sound | Rules 1 and 4 |
| Nintendo [2] | About 0.2 seconds from one screen to the next. With no movement at all, people could not tell what had happened | Rule 7 |
| Mario Kart World [3] | Choose how many players, and play | 086 does this |
| Xbox [4][5][6] | Back is on every screen, in the same place. Never colour alone. What has the focus is very easy to see | Rules 1 and 4 |
| Xbox [7] | Text at least 26 pixels at 1080p | Our 18 at 720p is 27 at 1080p, so it is right, and nothing may go under it |
| Children's design [8][9] | A picture *and* a word. An answer to every press. Little to remember. Show it, do not explain it | Rules 5 and 7 |

Two things we do differently on purpose. Nintendo leaves pictures out of its settings, because adults read faster without them; she is eight, so we keep
picture and word together. And children's guides warn against buttons at the bottom, but that is about hands resting on a tablet. With a controller it does
not matter.

No source gives a highest number of buttons. The six in rule 2 is our own number.

## The rules

### 1. One way back

- **One button for it: the pink arrow, top left, with ○ or Esc on it.** Same place, size and word on every screen, also in Settings and on cards.
- **It goes one step back, always.** From a first page that is the title, so the purple Home button goes away.
- **Nothing else closes a screen.** No Done, Got it!, Map or Close.
- On a page that is only for looking, Back has the ring, so ✕ closes it as well.
- The title has no Back. The pause card has Carry on, which does the same as ○.

### 2. How many buttons

Count everything she can press, except Back.

| How many | What to do |
|---|---|
| 1 | Yellow, bottom centre |
| 2 or 3 things to **do** | Under each other, yellow on top |
| 2 or 3 things to **choose** | Big cards in one row |
| 4 | Two by two for cards, one column for a menu |
| 5 or 6 | Two rows of three. **Six is the most** |
| 7 or more | Too many: take some away, or split it into pages or tabs |

- **Collections may have more** (hair, hats, teams), because it is all one question. Twelve at once is enough; more go on another page.
- **Tabs:** six at most, and L1 and R1 turn them.

### 3. Where things go

- **Title at the top, things to choose in the middle, the yellow button bottom centre.** Something extra goes top right, one or two at most.
- **Only a column, a row or a grid.** Rows under each other have the same number of columns, or Down could go to either of two buttons.
- **The ring starts** on yellow, or on what is picked now. Coming back, it is on what she pressed to leave.

| At 1280 by 720 | Pixels |
|---|---|
| Between two buttons | 16 at least, 24 is better |
| Between yellow and anything else | 24 |
| Between two groups | 48 |
| From anything to press to the edge | 36, because some TVs cut the edges off |
| Yellow button, height | 80 |
| Any other button, height | 56 |
| Text | 18 at least |

### 4. A colour means one thing

| Looks like | Means | Never for |
|---|---|---|
| **Solid yellow** | Go on. One on a screen | Closing, or what is picked |
| **Solid pink** | Back | Anything else |
| **Purple** | Everything else to press | |
| **Dark blue card** | Something to choose or open | |
| **Yellow edge and a tick** | This is picked, or on | |
| **White ring, a bit bigger** | You are here | |
| **Team and player colours** | Whose it is | Buttons |

- **Never colour alone.** There is always a tick, a ring, a picture or a word as well.
- **What cannot be used yet is not only grey.** It has a lock or says what is missing, or it is not there.

### 5. Words

- **One word for one thing, everywhere:** Play, Next, Again, Back, More, Carry on.
- **A button says what happens:** "Show me!", not "Yes, show me!".
- **Always a picture and a word.** No button with only a picture, except arrows.
- One or two words on a button, one short line on a card. No sentences to read before she can press.

### 6. Asking "are you sure?"

- **Only when something she made would be lost,** such as a team in Teams. Then keeping it is the yellow button. Everything else just happens.
- Better than asking is a way to undo it, as "Put back" does after "Surprise me!".

### 7. Every press answers

- **A sound and a movement at once.** One sound for moving, one for choosing, one for back.
- **A page inside a page is there in about 0.2 seconds.** The big wipe is only for going to another place: the title, a match, the map.
- **Nothing goes on by itself** while there is something to press.

## The review

Looked at on 29 December 2026 at 1280 by 720, with the keyboard. "To press" leaves out Back, Home, and Done where it only closes. Not looked at: a real
TV, a controller, other sizes, the new pages of 085 beyond "How many players?", More in Arcade, and the card after a lesson (only its code).

**The biggest problem is closing a screen.** It is called Home, Back, Done, Got it! and Map, in three colours and four places.

| Screen | To press | What is wrong | What to do | Size |
|---|---|---|---|---|
| **Settings** | 14 | Sound, picture and playing all at once. Done is yellow | Four cards: Sound, Picture, Playing, Controls. Each opens its own small page. Back instead of Done | Big |
| **How to play** | 0 | Six lessons on one page. Got it! is almost on the edge | Goes into Practice. One picture at a time, big, with Next | Big |
| **Moves** (pause) | 0 | Ten moves with text of 14 pixels, the smallest in the game | Tabs for Tricks, Scoring and Super. Bigger pictures of the buttons, and fewer words | Middle |
| **Title** | 8 | Pink Arcade. Two buttons that are only pictures. Down from Arcade could go to either of two | See the drawing below | Middle |
| **Pause** | 6 | Settings, Controls and Sound are three doors to the same thing | Carry on, Moves, Settings, Stop playing | Small |
| **Controls** | 14 | Rows of 3, 4 and 6, so Down is a guess. Put it back is only grey | A page of Settings. First which controls, then "Change buttons" for the rest, in even rows | Middle |
| **Learn first?** | 2 | "Yes" and "No". Escape starts the match instead of going back | "Show me!" and "Just play". Back goes to the title | Small |
| **My player** | 28 | 17 hairs at once. Surprise me! and the turning arrows are pink | 12 on a page. The rest purple | Middle |
| **After a match** | 2 | Yellow says "Back to Arcade", but Back is pink. Rematch is 36 high and 13 from the edge | "New match" and "Again", bigger and higher up | Small |
| **The map** | 3 | Nothing shows that left and right change the country. "Warm-up" is stuck to PLAY. Our team is under Home | Arrows beside the row of countries. The words under the name. Our team under Passport | Middle |
| **Passport** | 0 | A yellow Map button that only closes it | Back | Small |
| **Hello** of a country | 1 | No Back to see, though Escape works. GO! is in the corner. It goes on by itself after 5 seconds | Back, and PLAY bottom centre. It waits for her | Small |
| **Practice** | 5 | Home instead of Back | Back, and How to play as the sixth and last thing to press. The rest is good | Small |
| **Lessons** of a group | 5 | Nothing. The yellow lesson is what comes next | Leave it | |
| **After a lesson** | 3 | "All lessons" is Back under another name. "Once more" | Next and Again, with Back in the corner | Small |
| **Arcade: how many** | 2 | One line of words on one card and two on the other | Shorten one of them | Small |
| **Arcade: the match** | 5 | Nothing. **This is the example for the others** | Leave it | |
| **Arcade: pick one** | 6 | The question is white, on other pages it is gold | One kind of title | Small |

On every screen:

- **Two kinds of ring:** blue in `menus.css`, white in `title.css` and `pieces.css`. The blue one is the same colour as the edge of every button there, so it is hard to see.
- **Back and Home are 20 to 27 pixels from the edge,** not 36.
- **From the title to the next page takes at least 1.3 seconds:** a cheer (0.45) and the wipe (0.42 and 0.46), plus loading. Shorten it, but keep the fun.

### The title

```text
                 KICK & DUNK

             [  ✈  CAMPAIGN  ]            yellow
             [  ⚡  ARCADE    ]            purple, nearly as big

     [ Practice ]  [ Teams ]  [ Settings ]
```

Five buttons instead of eight. Controls and music go into Settings, How to play into Practice.

## Steps

- [x] The owner answers the three questions: see Decisions
- [x] The owner has read the rules and has nothing to change. Asked on 30 December, and the answer was yes
- [x] 085 and 086 are finished
- [ ] The rules go into `docs/game/style/README.md` and the `style` skill. Change what is different there now: Home on a first page
- [ ] **The pieces first,** so that most screens improve at once: one Back, one ring, one title, and yellow, purple and card in one CSS file. This is what
      is left of [080](../../parked/080-menu-pieces/README.md), without locks and coins
- [ ] **The test next.** `tests/e2e/buttons.spec.ts` also checks: at most six to press, one yellow, one Back in the same place, no text under 18, and the
      heights. Today it looks for the yellow button only as `.start`, so it misses `.yellow`, and that is how Got it! ended up so near the edge
- [ ] The pages missing from its list: Learn first?, Moves, after a lesson, and the new ones of 085. The three for making a team are in it. The passport and the hello are in it since 30 December
- [ ] The small ones: Learn first?, Practice, after a lesson, after a match, the passport, the hello, pause, Arcade
- [ ] Settings, with Controls in it
- [ ] The title
- [ ] Moves, How to play, the map, My player
- [ ] Sounds and speed, on all of them together

For each screen: a picture before, change it, a picture after at 1280 by 720, 1024 by 768 and 1920 by 1080, and go through it with only a controller. The
owner sees a picture of the title, Settings and the map before they are built.

## Decisions

The owner, 29 December 2026:

- **Home goes.** There is only Back, the pink arrow.
- **How to play goes into Practice,** and leaves the title.
- **The music button goes into Settings,** and leaves the title.

## Done when

- [ ] The test passes for every screen, with the new checks
- [ ] Every screen can be used with only a controller
- [ ] On the TV, nothing is cut off and everything can be read from the sofa (owner)
- [ ] **She is shown each screen and asked "what would you press?" and "how do you get out?"** She knows both at once, without help (owner)

## Sources

[1] [Famitsu](https://www.famitsu.com/news/201808/22162761.html) and [2] [GAME Watch](https://game.watch.impress.co.jp/docs/news/1139303.html), both on
Nintendo's talk about the Switch menus at CEDEC 2018, in Japanese. They are reports, not Nintendo's own text.
[3] [Ask the Developer: Mario Kart World](https://www.nintendo.com/en-gb/News/2025/May/Ask-the-Developer-Vol-18-Mario-Kart-World-Chapter-4-2832777.html).
Xbox Accessibility Guidelines: [4] [navigation](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112),
[5] [focus](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/113),
[6] [more than colour](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103),
[7] [text](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/101).
[8] [Nielsen Norman Group: how children think](https://www.nngroup.com/articles/kids-cognition/),
[9] [Google: building for kids](https://developers.google.com/building-for-kids/designing-engaging-apps).
The 36 pixels at the edge are the top and bottom margin in [Designing for Xbox and TV](https://learn.microsoft.com/en-us/windows/apps/design/devices/designing-for-tv).
