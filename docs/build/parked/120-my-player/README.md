# 120 My player

> **Now [036-my-player](../../active/036-my-player/README.md), without coins.** Work from that one. This is the old version with prices, kept in case.

Her own player, dressed up in the game itself, with new things to wear that coins open.

**At the end:** from the title screen she opens My player, tries on a crown, opens it, and scores a goal wearing it.

Read first: `../../parked/README.md`, `docs/game/character/` (above all `looks.md`), `docs/game/coins/`. Picture:
[my-player.png](../../parked/pictures/my-player.png).

## The screen

Her player big on the turntable, turning with the arrows. Tabs for Hair, Hats, Faces, Hands, Capes and wings, and
Colours, each a grid of cards. Her name and number are under her feet: press the name to type, and left and right on
the number make it go down and up.

**She can put on anything, locked or not.** The player wears whatever the blue ring is on. Pressing a locked card opens
the dialog, and what she opens goes on, ticked, at once. Back needs no "Save": it keeps what is ticked, and she changes
into that before the screen goes, so she sees what she will play in.

**It says whose player it is:** the face and purse at the top right. With two people playing, both faces are there, and
pressing the other one swaps.

## New things to wear

| 50 coins | 100 coins | 200 coins | 400 coins |
|---|---|---|---|
| Bunny ears | Star glasses | Gold crown | Butterfly wings |
| Cat face | Flower crown | Superhero cape | |
| Rainbow cheeks | Space buns (hair) | Rainbow hair (colour) | |
| Big bow | Long plait (hair) | | |

Every hair style, colour and extra we have today stays free, and so do her name and number.

## Steps

- [ ] What she wears, kept in her profile. 085 already gave everybody their own player, and put them in the match
- [ ] She is on her own team and is the one she starts with, in every size of match (040)
- [ ] The screen, with the turntable from `tools/shared/stand.ts` and heads drawn as in `src/presentation/characters/portrait.ts`.
      Both move into `src/`, because the game should not reach into a tool for them, and the tool uses them from there. The
      turntable needs a `dispose()`, and all the heads share one renderer for as long as the screen is open. A browser
      allows only a few at once, and then the oldest picture goes blank
- [ ] Where each thing is worn: hat, eyes, face, hands or back. In this screen, a new hat takes off the old one. It is a
      new field on `ExtraPart`, and the tabs come from the same list, so a place without a tab fails the typecheck. Hands
      are the gloves and wristbands we have. Every tab starts with "Nothing", such as "No hat"
- [ ] The twelve new things, a few at a time, cheapest first
- [ ] Rainbow hair needs hair with more than one colour: a new field in the player file, as in `looks.md`
- [ ] "Surprise me", using only what is hers
- [ ] She dances on the turntable when she opens something
- [ ] `docs/game/character/looks.md`: where things are worn, and capes

## Left out

Kit colours, because blue and red are how to tell the teams apart. Height, build and head size: those stay in the
character tool. Different balls. All could come later.

## Decisions

- **Only for looks.** Nothing she wears makes her faster or better.
- The character tool ignores locks, because it makes the players for everybody. That is a way round them, so when this
  is done, the front page has My player instead of "Make a player", and the links to the tools move into Settings.
- The other team may wear things she has not opened. Seeing a cape go past is the best advert there is.
- Capes and wings are part of the body, one mesh, as `docs/game/character/README.md` says. They tilt with the body and do
  not flap. Wings are small enough to see the ball past, and a cape leaves the number readable from the front.

## Done when

- [ ] Every new thing works with every hair style, the smallest and largest body, and every animation
- [ ] The number, the team and the ball are still easy to see from the game camera, whatever she wears
- [ ] Tests cover: her player survives a reload, and something locked is never worn in a match
- [ ] After opening and closing My player 20 times, every picture still shows
- [ ] It is as smooth with ten dressed-up players as it was before
- [ ] She has made herself and shown somebody (owner)
