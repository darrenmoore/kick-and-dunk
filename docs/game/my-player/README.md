# My player

The player that somebody has made, one for each [profile](../profiles/README.md), on a page of their own: Teams on the title and then a face, or `/?my-player`
for whoever plays now.

```text
src/game/my_player/
  kept.ts     what everybody's player looks like, kept in the browser. inTeam() makes them somebody of any team
  closet.ts   the tabs, and what is on each: name, picture, what it does to her, whether she has it on
  screen.ts   the page: the turntable, the tabs, the cards, name and number
src/presentation/stand.ts, player_stand.ts   the turntable, and somebody on it. The character tool uses the same
src/presentation/characters/surprise.ts      dressUp() is Surprise me, here and in the tool
```

## How it works

- **The ring tries on, a press keeps.** There is no Save. Whatever is not kept is off again as soon as the ring leaves the cards.
- **Nobody until she has made one.** Before that the game is as it always was. She begins as whoever she is now, so the page is never empty.
- **Put back** leads to how she looked before the first Surprise me!, however often she pressed it. Her name and number stay as they are now. Picking a
  card means that she likes it, and then there is nothing to put back.
- **In a match** her player is the star of [the team she made](../profiles/README.md#the-team-of-a-person), in its kit. `herPlayers()` in `arcade/choice.ts` puts them first, so they are also
  on the title, in lessons and in the passport.
- **`matesOf()` says who is on her side.** Whoever has her name or number comes last, because she began as a copy of them and would meet herself.
- **A saved game** has everybody in it as they looked then, so it does not change when she does.
- **One canvas for all the pictures** (`createPortraits()`), drawn one for each picture of the page. A browser drops the oldest canvas from the
  17th on, so everything here has a `dispose()`.

## Add something to wear

It is one entry in `extras.ts` or `hair.ts`: [looks.md](../character/looks.md). `worn` says where, and that is its tab. A new place to wear
something goes in `WORN_PLACES`, `VIEW_OF` and one of the `tabs`. Six tabs are the most. A tab with more than twelve things gets another page by itself. More hair of many colours is a line in `characters.swatches.hairMixes`.

## Traps

- What is saved is checked field by field: a broken one becomes the usual, and the rest stays. A new field has to have a value in
  `characters.new`, or everybody's saved player loses it.
- The keys that move the ring would write in her name. That is why it has to be pressed first: `createNameBox()` in `menus/pieces/`.
