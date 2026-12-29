# 036 My player

Her own player, dressed up in the game itself. Everything there is to wear is hers from the start.

**At the end:** from the title screen she opens My player, tries on a crown, keeps it, and scores a goal wearing it.

It comes after 034, so that her player can wear the kit of any team. Read first: `docs/game/character/` (above all `looks.md`), and the cards made in
033. Picture: [my-player.png](../../parked/pictures/my-player.png), without its coins and padlocks.

This was 120 in `parked/`, with coins. The owner dropped coins on 29 December, and wanted this one anyway.

## The screen

Her player big on the turntable, turning with the arrows. Tabs for Hair, Hats, Faces, Hands, Capes and wings, and Colours, each a grid of cards.
Her name and number are under her feet: press the name to type, and left and right on the number make it go down and up.

- The player wears whatever the ring is on. Pressing a card keeps it, with a tick.
- Back needs no "Save". She changes into what is ticked before the screen goes, so she sees what she will play in.

## New things to wear

Bunny ears, cat face, rainbow cheeks, big bow, star glasses, flower crown, space buns, a long plait, gold crown, superhero cape, rainbow hair and
butterfly wings. Everything we have today is there too.

## Steps

The screen with what we have already comes first. New things to wear come after it, a few at a time.

- [ ] What she looks like, kept on that computer in one small module like `campaign/progress.ts`, with a place for each person, for 085
- [ ] Her player in a match, in the kit of her team (034). They take the place of one of that team's four, and are who she starts with
- [ ] A saved game still shows her as she looked in it, also after she has changed
- [ ] The turntable from `tools/shared/stand.ts` moves into `src/`, and the tool uses it from there. It needs a `dispose()`. All the heads on the cards
      share one renderer: a browser allows only a few at once, and then the oldest picture goes blank
- [ ] Where each thing is worn: hat, eyes, face, hands or back, as a new field on `ExtraPart`. A new hat takes off the old one. The tabs come from the
      same list. Every tab starts with "Nothing", such as "No hat"
- [ ] The screen, with tabs that L1 and R1 change too, and My player on the title
- [ ] "Surprise me", and a little dance when she keeps something
- [ ] The twelve new things. Rainbow hair needs hair with more than one colour: a new field in the player file, as in `looks.md`
- [ ] `docs/game/character/looks.md`: where things are worn, capes, and how her own player is kept

## Left out

Coins and locks. Kit colours, because they are how to tell the teams apart. Height, build and head size: those stay in the character tool.

## Decisions

- **Only for looks.** Nothing she wears makes her faster or better.
- Capes and wings are part of the body, one mesh, as `docs/game/character/README.md` says. They tilt with the body and do not flap. Wings are small
  enough to see the ball past, and a cape leaves the number readable from the front.
- The name starts filled in, so a gamepad alone gets all the way through. Changing it needs the keyboard.

## Done when

- [ ] Every new thing works with every hair style, the smallest and largest body, and every animation
- [ ] The number, the team and the ball are still easy to see from the game camera, whatever she wears
- [ ] A test covers that her player survives a reload, and that a broken save gives a player who can play
- [ ] After opening and closing My player 20 times, every picture still shows
- [ ] It is as smooth with ten dressed-up players as it was before
- [ ] She has made herself and shown somebody (owner)
