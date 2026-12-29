# 058 Every win different

**Finished 2026-12-29.** A country can already choose the party after its match (`shows.party`), one of its own is in `../../active/065-campaign/`.
What only the owner can say is in `../../active/initial/PROGRESS.md`.

Winning looks the same each time now. Make her wonder what will happen this time.

**At the end:** ten wins in a row give ten different endings, and the words fit the match she has just played.

Read first: `docs/game/match/` (endings), `docs/game/library/`, `docs/game/character/animation.md`. Look at `../../active/initial/win-loose.png`.

## What changes from win to win

Each is a list to add to: one file or one entry, and it can turn up.

- **The party:** as now, balloons floating up, a shower of footballs and basketballs, a giant cup she lifts, fireworks that draw the team's
  badge, a slide on her knees through the confetti, the crowd running on, a lap in an open-top bus
- **The dance:** several, and her team joins in half a beat late. The other team claps
- **The words,** from what happened: BIG WIN!, JUST IN TIME!, WHAT A COMEBACK!, HOOP MACHINE!, NOBODY GOT PAST! They have to be true
- **One thing to remember** under the score, with a small picture: "Longest shot: 9 metres", "5 goals in a row", "3 headers"
- **The camera** comes in from another side, and the music has a few endings

Goals too, in a smaller way: she does not celebrate the same way twice running. Losing and drawing get two or three kinds each, always kind.

## Steps

- [x] The parts as lists, with the ending we have as the first of each
- [x] Choosing: never the same as the last few, some only after something special, such as the cup after five wins. Remembered on that computer
- [x] Words from the match's events, with a test for each that it is true
- [x] Four parties and four dances to begin with, then more
- [ ] Each campaign country (065) can add its own: lanterns in Thailand, blossom in Japan
- [x] All of them can be looked at from `/tools/library/`, or with `/?ending=won&party=balloons`
- [x] With less movement, and on Low, each still looks good and calm
- [x] `docs/game/match/`: how to add a party, a dance, some words

## Decisions

- Surprise comes from what happens on the pitch, not from prizes. Nothing to collect or miss here.
- Rematch stays just as quick to press.
- Eleven parties for a win, three for losing, two for drawing, and eight dances. How to look at each: `docs/game/match/endings.md`.
- "In a row" means won one straight after another: a draw ends it as well.
- Whoever of her team was not in the match runs on at the end, so that there is a real team to dance.
- After a goal the scorers take the dances in turns, seen from close by (055). Now and then a picture goes off in the sky (`sky-picture`, 057).

- The score, the thing to remember and the buttons are in one row at the bottom, and the words shrink once they are read, so that she is
  seen from head to foot.
- What is said goes by how long ago she last heard it, and only then by how rare it is.
- After losing, the nice part begins before three seconds, with a plucky tune and not the sad trombone.
- No match can end level now, so the two parties and the words for a draw wait for a match type that can. A win by one can have the
  dance battle.

## Done when

- [x] A test plays 20 wins and never sees the same party twice running
- [ ] She says "I got the bus!" (owner)
