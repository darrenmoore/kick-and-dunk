# The camera during a match

A view says which spot on the ground it would like to look at, and how near. One director moves the camera there smoothly, and
then as little as it takes to have every ball and every person in the picture. So no view can lose the ball.

The numbers are in `content/config/camera.json`, with sliders in the tuning panel (`/?play&debug`). The title and the endings have
cameras of their own, and the tools and the saved games keep the plain one of the arena file.

| For | Open |
|---|---|
| What moves the camera, and when | `src/presentation/camera/director.ts` |
| The sums: what is in the picture, how far it may slide, the spring | `src/presentation/camera/rig.ts` |
| One view | `src/presentation/camera/views/<id>.ts` |
| A big moment: when it comes and goes, which angle | `src/presentation/camera/moments.ts` |
| A camera round one spot, and keeping it inside the scenery | `src/presentation/camera/stand.ts` |
| Her view, its button, the label with its name, the right stick | `src/game/camera_crew.ts` |
| Remembering it | `view` in `src/game/settings.ts` |
| Shaking | `src/presentation/match/nudge.ts` |
| A replay: which goals, and how it runs. Where its camera stands | `src/game/replay/`. `src/presentation/camera/replay_shot.ts` |

`/?play&view=close` starts with that view without remembering it, until the button is pressed.

## Add a view

1. An entry in `views` in `camera.json`. Its place in the list is its turn with the button. `still` is for one that never moves.
2. `src/presentation/camera/views/<id>.ts`: `wants()` gives the spot and how near. Settings and the button find it by themselves.
3. Copy the sliders of another view in `tuning`, with the new id in each path.
4. `npx vitest run camera` plays whole matches with every view in every arena and three shapes of window. Then look at it with
   her in all four corners, in every arena.

## Big moments

A moment is laid over the view for a few seconds: `kick-off`, the look round before a match, and `score`, the close-up of whoever
scored. `fooled` takes the place of `score` when their keeper was seen to be fooled: the keeper's face first, then over to whoever scored.
Asking for one is a single call, and it is false if nothing may move or another one is going on:

```ts
director.play('score', { player: id });   // goes along with that player
director.play('kick-off');                // round the middle of the pitch, or say `at`
```

To add one, write an entry in `moments` in `camera.json` and make that call in `director.ts` or `camera_crew.ts`. In the entry:

- `after`, `in`, `hold`, `out`: seconds of waiting, coming, staying and going. They are real seconds, slow motion or not.
- `waits`: the match takes no steps until `hold` is over. A press skips it. Pause still pauses. After `kick-off` the match goes on waiting,
  [until somebody starts it](../match/README.md#a-match-waits-for-a-press).
- `angles`: used in turns, and it goes on from match to match. Each drifts `from` one place `to` another, with what
  `turn` (degrees; above 0 looks to the left, and the other way round in the left half), `down` (degrees), `tall` (how much of the picture's height
  somebody takes), `across` and `low` (where they are, from the middle to the edge) and `wider` (than the arena's own view) say.
- `first` in the call is somebody to see before `player`. It goes over from the one to the other as `passesOn` at the top of the file says.
- `push` is for **while the ball is in play**, with no angles: the view comes that much nearer and still keeps the ball and
  her in. `super` is one: it begins as somebody in her team winds up a super move.
  It gives way to a close-up, so a score straight after it is shown as always.

`npx vitest run camera-moments` tries every angle from everywhere on the pitch, in every arena and three shapes of window. It fails if the
scenery's edge or the crowd's backs show. `score` and `fooled` have to be over before the kick-off, 2.85 seconds after the goal.

A stylesheet can make room: `.picture` says which moment is going on in `data-moment`. The hints hide that way.

When she changes to Whole pitch in the middle of one, it glides back as when she skips it. Only a calmer picture cuts.

**No moment** in a calmer picture or in Whole pitch, none when the others score, none in practice (play goes on there), and no opening
at a rematch.

## A replay

Now and then a great goal or hoop of a team with a person in it is seen once more from beside the goal, partly in slow motion, with "Replay" in the
corner. Its numbers are `replay` in `camera.json`, and `mostInMatch` 0 turns it off.

- **Which ones** is in `isGreat()` in `reel.ts`: a super, a move worth `movePoints`, a long hoop, or a hard shot from further than `longGoal`. That is
  two or three in a match of three minutes. It is a treat, so when you add a reason, count again.
- **When:** in the last step of `scored`, after the dance and the close-up. So it is the same for a kick-off, half time, golden goal and the end.
- **The match waits** as for the opening: `play.ts` asks `begins()` before every step, and takes none while `isOn`. Nothing that is shown goes to the score, the
  words, the sounds, the story or the saved game. Only the sparks of a kick or a move go off again.
- **It costs next to nothing.** `play.ts` copies the state before every step anyway, and `reel.ts` holds on to the last two seconds of those copies: about a
  megabyte with ten players. Nothing is played again.
- **Any press skips it,** of either person, on anything (`src/game/input/any_press.ts`), and does nothing else. Only from when the replay
  can be seen: she is often still pressing away after her goal.
- **None** in a calmer picture, in Whole pitch, in practice and in lessons. Only whoever says `replays` to `startGame()` gets them, so a film of the game has none.

`cut()` in `view.ts` and `show.ts` says that the next picture is of another moment. Without it a ring flies across the pitch, and old fireworks hang
in the replay. A move is done with the same clip as before, or a slam dunk would turn into another one.

To see one: `/?play&debug`, a full bar, and score with the super. `npx vitest run replay` and `npx playwright test replay` try it.

## What must stay true

- **It slides and never turns during play.** Only a moment turns, when there is nothing to steer. Turning makes people feel sick, "right" on the stick would stop being right, and the
  painted scenery is a flat cloth that is only right from one angle.
- **Whole pitch, and any view in a calmer picture, is exactly the camera of the arena file.** Nothing moves then, the right stick neither.
- **It only reads the match.** Real seconds go in, so slow motion does not slow it down, and 0 while paused.
- **Everything outside play is the whole pitch:** after a score and its close-up, before a kick-off, at the end. Practice has no clock and so no such moments.
- **Her name and the charge bar stay as big on the screen as in the whole pitch.** `overhead.ts` works that out from `director.home`,
  a camera that always sees the whole pitch. The small names over the others (`names.ts`) do the same, and are away during a big moment.
- **Fireworks are aimed with `director.home` too,** because the camera is on its way there. In practice it stays, so there they
  are aimed with the camera itself.

- **Sounds come from where things are in the picture.** `panOf()` in `camera_crew.ts` tells `match_sounds.ts` how far to a side.
  Scores, whistles, music and the crowd are for everybody and stay in the middle.

## Gotchas

**She cannot see the goal when she shoots.** `goalward` in the view is how many metres it leans to her goal while she has the ball.

**The camera brakes as if it hit a wall.** A limit that is only for looks was used on the way, such as `keepIn.beyondGoal`. It belongs in
what the view wants. Only the cloth, the crowd and the ball may stop the camera itself.

**A close-up has turned less than its entry says, or looks down more.** `withinScenery()` did that: near a goal it would stand
in the goal, on a wide screen it would see past the cloth, and by the near line it would look through the crowd. Leave it.

**A close-up always has the same angle.** Somebody stands in front in the others, or a script loads the page again each time: the turns
begin afresh then.

**The camera lurches when a ball flies fast.** Something reached the edge of the picture before the view had thought of it. It is
`keepIn.lookAhead` that thinks ahead, and `keepIn.aim` that leaves room. `keepIn.must` is the last word and moves the camera at once.

**The ball is behind the score or the hints.** Both `keepIn` lists stop short of them. When either gets bigger, change those numbers.

**An edge of the scenery shows.** `limit()` in `rig.ts` works out how far it may slide from the arena file and `backdrop()`. Something that
is drawn narrower than the cloth is not known there: make it as wide as the cloth.

**A picture made by a script is of the title, or a test fails half way.** Somebody saved a file and the dev server reloaded the page. For a
script: `await page.routeWebSocket(/.*/, () => {})` before opening it. And give the page `navigator.getGamepads = () => []`, or a gamepad
that is plugged in plays along.
