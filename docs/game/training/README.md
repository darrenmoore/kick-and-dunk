# Lessons: the coach shows it, she does it

Practice on the title opens a page with the coach and four big cards: First steps, Tricks, Scoring and Super. Each opens a page with only its own lessons. In a lesson the coach's way is shown first, slowly, and then she
does it three times, with a star for each. Nothing is locked, nothing can be failed, and the next lesson is always chosen already.

```text
src/game/training/
  course.ts           a lesson from start to finish, without a screen: watch, try, done. Also the list of lessons
  turns.ts            counts her stars, and says how fast time goes while the button waits for her
  attempt.ts          one go at a move, in a match of its own
  first_steps.ts      the same for what is not a move: running faster, passing, shooting…
  kept.ts             which stars she has, in localStorage as `kick-and-dunk.training`
  stars.ts            the stars, as a drawing
  travel.ts           going into a group and out again
  stage.ts            the pitch, with the game's own camera, effects and sounds
  lesson_screen.ts    what the coach says, the big button, and "Well done!"
  practice_screen.ts  the four groups, and the lessons of one
  how_to_play.ts      the whole game in seven pictures, over that page
  class.ts            who is on the pitch in a lesson, and who teaches
  training.ts         what comes after what
content/config/training.json   the words, the order, the pace, and who the coach is
```

The Campaign has the same lessons with a captain as the coach, once instead of three times: `goes` in `createLessonScreen()`. See [campaign](../campaign/README.md#learning-one).
The moves tool uses `attempt.ts`, `turns.ts` and `stage.ts` too.

**How to play** is one picture at a time, for somebody who wants to see it all first. It lies over Practice as the passport does over the map, and "Try it!" on the
last one opens the first group. Another picture is an entry in `STEPS`: a title, one short line, a drawing of 280 by 170, and the actions whose buttons it shows.

## How a lesson goes

1. **Watch.** Everybody stands still for `seconds.settle`, and then the move is done for her, slowly until the ball is hit.
2. **Try.** The match waits where the move fits. Time nearly stops while the button would do it: `pace.whileWaiting`, one number for each star she has.
3. **The last star** is at full speed, with somebody who walks about and a keeper.
4. Missing `showAgainAfter` times running shows it again. Only moves go by. Whatever is a first step waits for her for as long as she likes.

Every go is a new match of a few seconds, through the same `match.step()` as a game. So what works in a lesson works in a match.

## Another lesson

- **For a new move:** an entry in `moves` in `training.json`: its `group`, `tell`, what the coach says, and `cheer`, the line on the
  Well done card. That one never says that she scored, because the star is for doing the move. The scene, the
  button and the name are known already. `tests/simulation/training.test.ts` fails for a move that has none, and does every lesson with only its button.
- **For something else:** an entry in `firstSteps`, and one with the same id in `first_steps.ts`: where it is practised, when it counts, and how the coach does it.
- **The order** is that of the file. Up to six fit in one group.
- **Another group:** an entry in `groups` in `training.json`, with a short line about it and an `icon` from `src/game/menus/pieces/icons.ts`. A test fails for a lesson
  whose group is not there. With Just play and How to play, four is the most that the first page has room for.
- What the coach says is one or two short sentences. With "Watch me!" or "Your turn!" before it, it has to fit on one line at 1024x768: about 57 letters.

## The coach

A character with the role `coach`, made at `/tools/character/` like any other. **`savedCharacters()` never answers a coach**, so nobody who picks a team, a
bench or a star can get one by accident. Ask with `savedCoach(id)`. The clothes are `coachKit` in `characters.json`, because a coach belongs to no team.

On the pitch the coach is only a picture (`src/presentation/match/coach.ts`): the match does not know about them, so no ball hits them. They stand at the far side, a
little behind her, or ahead of her when she runs along the wall there, so that nothing is ever over their head: `placeCoach()` in `stage.ts`, and
`coachStands` in `training.json`.

## Asking first

Whoever opens Arcade or Campaign and has never had a lesson is asked "Learn the tricks first?", until she has answered once on that computer. Back goes to the title, and is no answer. The browser tests start as if she had been
asked already (`storageState` in `playwright.config.ts`).

## Look at it

The camera of the menu page drifts. In `screen` in `training.json`, `camera` and `inside` have to keep the line at the side of the pitch clear of the bottom edge
all the time, or it flashes there. Look at both 16:9 and 4:3 after a change.

`/?practice` is the page and `/?practice=wall-run` one lesson. `/?play=practice` is "Just play": the pitch to herself.
