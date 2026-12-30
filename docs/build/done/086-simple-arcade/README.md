# 086 Simple Arcade

Arcade asks one small thing at a time.

**At the end:** Arcade, "2 players", each picks their face with their own controller, PLAY.

It comes after 085, which makes the people to choose from. Read first: `docs/game/style/`, `docs/game/match/arcade.md`, `src/game/arcade/`, and 100 for seats.

**Already done,** 29 December, with 038: "2 players" and "Surprise me!" are away from PLAY, in the top right corner, there is more space between all the
buttons, and the end screen has "Back to Arcade". The rest is as it was. Practice was made in the same way as this: one small question, and then the next page
(`src/game/training/practice_screen.ts`).

## What is wrong now

The owner, 29 December: the selection screen is too heavy. It has eleven things to press: Home, seven cards, PLAY, "2 players" and "Surprise me!".

- **"2 players" does not belong there.** It is the first thing to know, and it is hidden among the rest.
- **"Surprise me!" was right beside PLAY,** and their daughter pressed it by mistake. It is in the corner now, but still on this screen.
- **The cards are not balanced.** Match has five lines, How hard has four, and Where has two, so the row looks crooked.

## The new way

**1. How many?** Two big cards and nothing else. The ring is on what was chosen last.

```text
          ┌───────────────┐   ┌───────────────┐
          │   (one face)  │   │  (two faces)  │
          │   1 PLAYER    │   │   2 PLAYERS   │
          └───────────────┘   └───────────────┘
```

**2. Who?**

- **1 player:** pick a face. Whoever played last has the ring, so it is one press.
- **2 players:** one screen in two halves. Each presses a button on their own controller to come in, and picks a face with that same controller. A face
  that is taken cannot be picked again. When both have a tick, it goes on by itself.

**3. The match.** PLAY is chosen already, and there are three cards:

```text
   ← Back                  SKY  VS  RED
        ┌─ WHERE ─────┐ ┌─ MATCH ─────┐ ┌─ AGAINST ───┐
        │ Sunset City │ │ Quick Match │ │ Red         │
        └─────────────┘ └─────────────┘ └─────────────┘
                        [  ▶ PLAY  ]

                           More
```

- **With two people** the third card is "How": Against, or Together.
- **Every card has the same three things, and no more:** what it is, a picture, and a name on one line. The rest, such as "Three minutes. Most points wins!",
  is shown when the card is open, where there is room for it.
- **Nothing is beside PLAY.** More is under it, small, so that a press too many does no harm.
- **More** has the rest: How hard, Pitch size, Our team, the other team when two play, and "Surprise me!". All as it was last time, so nobody has to
  open it.

Back always goes one step back. After a match, "Back to Arcade" (038) goes to step 3, with the same people and controllers.

## Steps

- [x] The order of the steps, apart from how they look, so that Back and "Back to Arcade" have one place to ask
- [x] How many?
- [x] Who, for one: the faces of 085
- [x] Who, for two: joining from `src/game/arcade/two.ts` and choosing, on one screen, each with their own controller
- [x] The match screen with three cards that are all alike, and More
- [x] "Surprise me!" goes to More, and "2 players" goes
- [x] Changing who plays is Back, so "You" and "2 players" go from the match screen
- [x] The new pages in the list of `tests/e2e/buttons.spec.ts`
- [x] `/?arcade` still goes straight to the match screen, and the tests do too
- [x] `docs/game/match/arcade.md`

## Decisions

- **Pressing again during the sweep no longer skips the match screen.** With questions in between, a press too many would have started a match nobody had set up.
- Nothing that can be chosen today is taken away. It only moves to More.
- The cards are the ones from 033. Every list still comes from the content files.
- Two on one keyboard is not in here: that is 100.

## Done when

- [x] From the title to a match with what was chosen last: four presses for one person, one of them on Arcade. In `arcade.spec.ts`
- [x] Two people with a controller each get into a match without touching the keyboard, in a browser test
- [x] Nobody can pick the same face, and pulling out a controller while choosing says whose it was
- [x] No step has more than six things to press, apart from the faces and More
- [x] The three cards are the same size and have the same number of lines, with the longest names we have, at 1024 by 768 and 1280 by 720
- [x] The owner has seen a picture of all three steps before the rest is built: 29 December, "ok good"
- She gets both of them into a match without help: in `qa-1`
