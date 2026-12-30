# Endings: a different one each time

Every ending is put together from five parts: a **party**, a **dance**, the **words**, **one thing to remember** and a **fanfare**.
Each part is a list, and a new entry can turn up without telling anybody else.

```text
src/game/ending/
  ending.ts      the card, the buttons, and when what begins
  scene.ts       puts the players of the party that was chosen on the street, and moves them and the camera
  outcome.ts     won, lost or drew for her, and who was there
  story.ts       listens to the match and writes down what happened: createStory(), and Story
  plan.ts        planEnding(): one ending out of the lists
  choose.ts      longAgo() and pickFresh(): never what came lately
  seen.ts        what came lately, kept in localStorage as `kick-and-dunk.endings`
  party.ts       what a party is, and the list
  parties/       one file for each party
  dances.ts      the dances after a win
  words.ts       the big words
  remember.ts    the line under the score
  fireworks.ts   the classic party, which goes off in rounds. All friends uses it too
content/config/ending.json   cameras, streets and times (`parties`), and the numbers of the effects (`effects`)
```

## Two people

`outcomeOf()` has as `mine` whoever won when they played each other, with their own story, and the other in `two.other`. Then the words are "Ruby wins!", the line under
the score is kind to the other, and only parties with places for the other team are used, so that nobody is missing. `/?ending=lost&two=against` shows the second one winning.

## How one is chosen

- **Party and dance:** whatever she has never had comes first, then those from longest ago. `special()` is for a party that only comes
  after something: the cup for every fifth win, the bus for three in a row, a win by five or a comeback from three behind. A special one is taken
  before any other, unless she had it only just now. `suits()` is for one that is as usual as the others, but only fits some matches: the
  dance battle needs a win by one.
- **Words and memory:** only what is true. Whatever she has not had in the last ten comes before anything she has, and of those the rarest
  (`rare`) wins. Somebody who wins easily fits the same few every time, so rarity alone said "Goal machine!" every third match. Words
  without `fits` can always be said. The few with `first` (golden goal, last second, just in time, comeback) go before everything, but not
  twice running.
- **Losing and drawing** have parties of their own and no dance, apart from the dance-off.
- An ending that was asked for in the address is not remembered, so looking at one does not change what she gets.

## Look at one

`/?ending=won&party=balloons&dance=robot&words=comeback&remember=far-shot`. Each part is optional, and an id that does not
exist gives any other. The match is made up, so words asked for this way need not fit it. The effects alone are in `/tools/library/`.

| Won | Lost | Drew |
|---|---|---|
| fireworks, balloons, ball-shower, cup, bus, knee-slide, sky-pictures, fans, giant-ball, disco, lanterns, dance-battle | rain-cloud, starfish, good-game | friends, dance-off |

## A party

1. Copy the nearest file in `parties/`. `disco.ts` has everybody in one place, `balloons.ts` has them move, `cup.ts` has
   somebody carry something.
2. Its numbers go in `ending.parties.<name>`: `position`, `target` and `fieldOfView` of the camera, `from` where it comes in, and the
   `street` in colours of its own. It should be told apart from the others at a glance from across the room: other colours, other
   things, another movement, another camera.
3. `places`: her, four of her team and two of the others. The nearest come first, because Low leaves the last ones out. Whoever is missing
   comes from the saved characters of her team.
4. `moves(who, seconds, calm)` says where somebody is after so many seconds. Work it out from the time alone and do not add up: the
   test asks for any moment. `follows()` takes the camera along.
5. `begin(stage)`: what goes off, with `stage.in()` and `stage.every()`, never `setTimeout`. Call `stage.dance()`, or set `still` when they have
   their hands full.
6. `needs`: how many of each effect are on at once. A test counts them, because one that is made too late holds up the picture.
7. Look at `stage.effects` (0 is nothing) and `stage.calm` (nothing bangs, sweeps about or rushes).
8. `npx vitest run ending`. It says when her face is behind the words, the score or the buttons, for every
   dance and trick, when her shoes are, and when somebody stands right behind somebody else. Then look at pictures at 0.3, 1, 3, 6
   and 12 seconds, also with `quality=low`.

The big words come first, at the top. After 2.3 seconds they become a sticker in the bottom left corner, and the score takes their place, so she never
has both to read. After a match of the tour the captain talks down there, and the sticker goes to the top left. The two buttons are beside each other at
the bottom, a little right of the middle. Between 0.23 and 0.81 of the height everything is hers, and beside the score everything above that too. **Show her from head to foot**, or eight dances are eight ways to move a head: her feet above
0.81 of the height, or they are behind the buttons. The places are in `ending.css` and in the test, so change both.

The floor fills half the picture, so its colours (`street.floor`) tell two parties apart sooner than the sky does.

## A dance

A clip that loops, in `party_clips.ts` ([animation.md](../character/animation.md)), and an entry in `dances.ts`. `beats` is how many it has in one
round: her team joins in half a beat later. The same clips follow a goal in the match: `goal_dance.ts` in `src/presentation/animation/`.

## Words, and one thing to remember

1. An entry in `words.ts` or `remember.ts`. Up to 16 letters for words.
2. It has to be **exactly** true: "Just in time!" is a win by one whose winning goal came in the last ten seconds, and not nearly that.
   Round down. If `Story` does not know it, write it down in `story.ts` from the match's events.
3. Kind, always. After a match that was lost, only what went well. An own goal has no `player`, so nobody is ever told.
4. A line in `tests/unit/ending-words.test.ts` with a match where it is true and one where it is only just not. The test fails without.
5. A new picture for a memory goes in `ICONS` in `src/presentation/graphics/result.ts`.

## A fanfare

A sound ([adding.md](../audio/adding.md)) and its id in `FANFARES` in `plan.ts`. Losing always has `lose`, and a draw has `draw`, without the shout "We win!".

## Losing

Again works after a second and a half, so whatever is nice about it has to begin before three seconds. Gloomy at first is fine and
funny. By about four seconds everybody in her team is laughing, and nobody is left sulking.

## Drawing

No match type can end level now: they go on until a golden goal, or have no clock. `friends`, `dance-off` and the words for a draw wait for
one that can (`"draw"` in `match-types.json`). The address shows them.
