# Design

Finished on 31 December 2026. What only a person can say is in [qa-1](../../active/qa-1/README.md).

Go through every screen once, and make them all follow the same few rules.

**At the end:** she can pick up the controller on any screen and know in one second what to press, and how to get out.

The rules are in [docs/game/style/](../../../game/style/README.md), which is the only place for them. The owner said yes to them on 30 December. This file
has where they come from, what is wrong on each screen, and how far it is.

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

No source gives a highest number of buttons. The six in rule 2 of the style page is our own number.

## The review

Looked at on 29 December 2026 at 1280 by 720, with the keyboard. "To press" leaves out Back, Home, and Done where it only closes. Not looked at: a real
TV, a controller, other sizes, the new pages of 085 beyond "How many players?", More in Arcade, and the card after a lesson (only its code). This is how it
was then: Steps says what has been done since.

**The biggest problem is closing a screen.** It is called Home, Back, Done, Got it! and Map, in three colours and four places.

| Screen | To press | What is wrong | What to do | Size |
|---|---|---|---|---|
| **Settings** | 14 | Sound, picture and playing all at once. Done is yellow | Four cards: Sound, Picture, Playing, Controls. Each opens its own small page. Back instead of Done | Big |
| **How to play** | 0 | Six lessons on one page. Got it! is almost on the edge | Goes into Practice. One picture at a time, big, with Next | Big |
| **Title** | 8 | Pink Arcade. Two buttons that are only pictures. Down from Arcade could go to either of two | See the drawing below | Middle |
| **Pause** | 5 | Settings, Controls and Sound are three doors to the same thing | Carry on, Settings, Stop playing. Moves stays out | Small |
| **Controls** | 14 | Rows of 3, 4 and 6, so Down is a guess. Put it back is only grey | A page of Settings. First which controls, then "Change buttons" for the rest, in even rows | Middle |
| **Learn first?** | 2 | "Yes" and "No". Escape starts the match instead of going back | "Show me!" and "Just play". Back goes to the title | Small |
| **My player** | 28 | 17 hairs at once. Surprise me! and the turning arrows are pink | 12 on a page. The rest purple | Middle |
| **After a match** | 2 | Yellow says "Back to Arcade", but Back is pink. Rematch is 36 high and 13 from the edge | "New match" and "Again", bigger and higher up | Small |
| **The map** | 3 | Nothing shows that left and right change the country. "Warm-up" is stuck to PLAY. Our team is under Home | Arrows beside the row of countries. The words under the name. Our team under Passport | Middle |
| **Passport** | 0 | A yellow Map button that only closes it | Back | Small |
| **Hello** of a country | 1 | No Back to see, though Escape works. GO! is in the corner. It goes on by itself after 5 seconds | Back, and PLAY bottom centre. It waits for her | Small |
| **Practice** | 5 | Home instead of Back | Back, and How to play as the sixth and last thing to press. The rest is good | Small |
| **Lessons** of a group | 5 | Nothing. The yellow lesson is what comes next | Leave it | |
| **After a lesson** | 3 | Back is beside "Once more", not in the corner | Next and Again, with Back in the corner | Small |
| **Arcade: how many** | 2 | One line of words on one card and two on the other | Shorten one of them | Small |
| **Arcade: the match** | 5 | Nothing. **This is the example for the others** | Leave it | |
| **Arcade: pick one** | 6 | The question is white, on other pages it is gold | One kind of title | Small |

On every screen:

- *Done:* **Two kinds of ring:** blue in `menus.css`, white in `title.css` and `pieces.css`. The blue one is the same colour as the edge of every button there, so it is hard to see.
- *Done:* **Back and Home are 20 to 27 pixels from the edge,** not 36.
- *Done:* **From the title to the next page takes at least 1.3 seconds:** a cheer (0.45) and the wipe (0.42 and 0.46), plus loading. It is 0.7 now, plus loading.

### The title

```text
                 KICK & DUNK

             [  ✈  CAMPAIGN  ]            yellow
             [  ⚡  ARCADE    ]            purple, nearly as big

     [ Practice ]  [ Teams ]  [ Settings ]
```

Five buttons instead of eight. Controls and music go into Settings, How to play into Practice.

## What the owner asked for already

On 29 December, screen by screen. All of it is built, so it must still be true after this work:

- **Home:** at the start it is plain that Campaign is chosen, above all with a controller. Arcade has no line of words under it
- **Settings:** a big title, no key pictures under Camera, and a nice sound on the way out
- **How to play:** not too low on the screen
- **Practice:** opening a group feels like moving into it, and nothing flashes at the bottom of the page
- **In a lesson:** the words at the top are never over the coach's head
- **Well done:** big stars, a big title, words that do not sound like a three-year-old, Next bigger than the rest, and Back
- **Pause:** few things to press, and no Moves. The title is as big as on every other dialog

## Steps

- [x] The owner answers the three questions: see Decisions
- [x] The owner has read the rules and has nothing to change. Asked on 30 December, and the answer was yes
- [x] 085 and 086 are finished
- [x] The rules are in `docs/game/style/README.md` and the `style` skill
- [x] **The pieces first,** so that most screens improve at once: one Back, one ring, one title, and yellow, purple and card in one CSS file
- [x] **The test next.** `tests/e2e/buttons.spec.ts` checks the sizes, the edges, the words, one Back and one yellow. Its list of
      pages that were not made like that yet, `LATER`, is empty and gone since 30 December
- [x] The pages missing from its list
- [x] The small ones: Learn first?, Practice, after a lesson, after a match, the passport, the hello, Arcade, and Back on the map
- [x] Settings, with Controls in it
- [x] The title and the pause card
- [x] How to play, the map, My player. 30 December: pictures at the three sizes, and a script went through all three with only a controller
- [x] Sounds and speed. 30 December: L1 and R1 in Controls, and Fireworks and Shaking, are heard now. A script measured 1.8 to 1.9 seconds from a press on
      Practice until the wipe had gone, most of it loading. A second press 0.4 to 0.8 seconds after Play on the map still skips hello
- [x] The rest of the pieces, when all of the above is done: see "The pieces" below

For each screen: a picture before, change it, a picture after at 1280 by 720, 1024 by 768 and 1920 by 1080, and go through it with only a controller. The
owner sees a picture of the title, Settings and the map before they are built. They were shown on 30 December, and the owner said to go on with everything.

## The pieces

How the screens are **built**: one set of buttons, cards and dialogs that every menu is made from, in `src/game/menus/pieces/`. It was a folder of its own,
`menu-pieces`, until 30 December. It comes last, because its test can only pass when every screen uses the pieces.

- **A piece is a function that gives back an element.** No library such as React: the pieces are few, and what is there works.
- **A piece looks the same wherever it stands.** Its CSS starts with its own class and never with the name of a page. A page says where a piece goes, never how
  it looks.
- **A page makes no button, no colour number and no ring of its own.** If something is missing, it becomes a piece, or a kind of an existing one.

| What | Uses the pieces? |
|---|---|
| Every menu, page, dialog and card, with the pause card and the buttons after a match | **Yes, always** |
| Scoreboard, Hype bar, big words, countdown | No. They are graphics, with their own list in `src/presentation/graphics/`. Only the colours and the font are the same |
| The tools, and the tuning panel | No. They are for a grown-up at a desk. Only the colours are the same |

Steps:

- [x] Every colour by name, in one file, `colors.css`. `tools/shared/style.css` takes its colours from it. Shades that are nearly the same become one: the yellow has three
- [x] What is still missing: tabs, and the card over the game. Tabs, lesson cards, keys, the number box and a button with a badge are pieces now. The pause card uses them already. On or off and a slider are in `pieces/rows.ts`
- [x] A Menus tab in `/tools/library/`, with each piece in each of its states and the longest name we have: "A new tab" in `docs/game/library/adding.md`
- [x] A test that finds a button or a colour number made in a menu outside `pieces/`, so that it stays this way
- [x] `docs/game/style/`: what pieces there are, when to use which, how to add one
- [x] Pictures of every screen before and after: nothing looks different, except those shades. 47 pages at 1280 by 720, compared by a script and by eye.
      Not at the other two sizes, because only colours and no sizes were changed

Left out: a new `src/game/ui/` with a folder for each piece, because `pieces/` does that already. Coins, prices and locks.

## Decisions

The owner, 29 December 2026:

- **Home goes.** There is only Back, the pink arrow.
- **How to play goes into Practice,** and leaves the title.
- **The music button goes into Settings,** and leaves the title.

## Done when

- [x] The test passes for every screen, with the new checks. 30 December: `buttons.spec.ts`, 38 pages, and 9 more that only two people see
- [x] Every screen can be used with only a controller, only the keys, and only the mouse. Typing a name is the one thing that needs the keys.
      `buttons.spec.ts` gets to everything on 38 pages with the arrow keys, and clicks its way through them with the mouse. A controller goes the same way in
      the code, and a script went through the map, Practice, How to play and My player with one. With a real one: (owner), in `qa-1`
- [x] No menu makes a button or a colour outside `pieces/`, and a test says so. Every piece is on the Menus tab
- [x] In qa-1: on the TV, nothing is cut off and everything can be read from the sofa (owner)
- [x] In qa-1: **she is shown each screen and asked "what would you press?" and "how do you get out?"** She knows both at once, without help (owner)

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
