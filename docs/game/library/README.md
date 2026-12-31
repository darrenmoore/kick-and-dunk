# Effects and graphics

What the game shows for a moment or lays over the picture, and the page to look at all of it:
`/tools/library/`.

| | Effect | Graphic |
|---|---|---|
| What | Something in the 3D world that happens once and is over: a burst, a shower | Something flat on top of the picture: big words, a meter |
| Made of | Three.js | HTML and CSS |
| Where | `src/presentation/effects/<name>.ts` | `src/presentation/graphics/<name>.ts` and its `.css` |
| Shared parts | | `lettering.ts` (comic-book letters), `badge.ts` (team animals), `graphics.css` (places, font) in `src/presentation/library/` |
| What a file gives | `Effect` in `src/presentation/library/effect.ts` | `Graphic` in `src/presentation/library/graphic.ts` |

- [adding.md](adding.md): make an effect or a graphic, and look at it.
- [gotchas.md](gotchas.md): what you see, why, and what to do.

## Pieces of menus

In `src/game/menus/pieces/`, for every page of the game. Use them before drawing another button:

| Piece | When |
|---|---|
| `settingCard()` | Something that can be changed: what it is, a picture, what is chosen now. A press opens the choices |
| `openChoices()` | All there is to pick from, over the page. The page shows what the ring is on, and only a press keeps it |
| `choiceCard()` | One of those, on a page that lays them out itself, as Dress up does. Yellow edge and tick: picked. White ring: where she is |
| `doorCard()` | A wide card that opens a page: a big picture, a name and a few words. Settings has four |
| `rows()` with `switchRow()`, `sliderRow()`, `choiceRow()` | Settings, under each other: on or off, how much, or a few choices behind it |
| `tabButton()`, `lessonCard()`, `groupCard()`, `keyCard()`, `createNameBox()`, `createNumberBox()` | What their names say. See them on the Menus tab |
| `backButton()` | The one way back, with the key or the button of the pad on it. It puts itself at the top left |
| `pictureButton()` | A button with a picture: `yellow` for the one that takes her on, `purple` for the rest |
| `questionPage()` | A page with a gold question and Back. Add the yellow button to it, and the ring starts where the page says |
| `overPage()` | A card over a page that is there already, with Back in the corner of the page and not on the card |
| `openAsk()` | One question, a line of words and two answers under each other |
| `icon()` | A picture for a button, by name. All of them are in `icons.ts`. `iconPicture()` puts one on a card that has no drawing |

How they may be used is in [../style/](../style/README.md). Always a picture and a name, and about five words more if it is not plain what it is. Nothing smaller than 18 pixels at 1280 by 720. `turnPage` in
`openMenu()` is for L1 and R1 on a page with tabs. `createLiveCaps()` draws buttons that change with what is in her hands.

Animations are on the page too, but are made as in [../character/animation.md](../character/animation.md).
Sounds have [their own page](../audio/README.md), and so do [arena pieces](../arena/pieces.md).

## How it works

- `registry.ts` finds every file in both folders. The page lists what the registry has, so a new file needs
  no work there.
- An effect draws itself from its `age` in seconds and nothing else. That is what lets the page slow it down
  and stop it anywhere.
- `createEffectPlayer(parent)` plays effects by name, moves them on and hides them when they are over. It
  keeps finished ones and uses them again, because making one takes long enough to be felt in play.
- A graphic has a `show(state)`. It compares the state with the last one and plays the change by itself: hand the
  scoreboard a higher score and it does the rest. When to show what is up to the match.
- A graphic's `samples` are lists of states. The page shows them one after another, so changes can be seen.
- "All together" on the Graphics tab shows the first sample of every graphic where a match has it. Look there for
  things that overlap.

## In a match

- **An effect:** `src/presentation/match/show.ts` hears every event and decides what goes off, where, when and in whose
  colour. A new effect is a line there. How much each kind of score gets is in `effects.show`: a goal, a hoop and a
  long hoop have a plan each. For a goal, about a metre in front of the goal line looks best: on the line, half of it is
  lost behind the goal.
- **Close calls**, such as running round somebody, have [a page of their own](../excitement/README.md). How exciting the match is makes the ball's
  trail wider and longer.
- **A picture in the sky** goes off after some of her team's scores, never the same twice running: `excitement.skyPicture`. It goes along with the
  camera, so it is in the same corner of the picture in every view.
- **A move:** see [below](#how-a-move-looks).
- **While she runs faster:** a trail in the team's colour behind anybody who does, and a little dust, from `effects.sprint`. A
  calmer picture and Low have a fainter trail and no dust. The ring at her feet that shows how much is left is `energyRing()` in
  `match/marks.ts`. Only she has one, and it hides when it is full.
- **Whose score:** all of that is for her own team. The others get one small burst (`effects.show.theirStrength`).
- **A calmer picture** gets half the fireworks and a light fall of confetti, as in the party after a match
  (`src/game/ending/fireworks.ts`), and nothing that bangs or sweeps about. The colours of both parties are `effects.partyColors`.
- **Made before play.** Add a new effect to `MADE` in `show.ts` with how many can be on at once. The game draws all of
  them once behind the loading picture (`prepare()` in `viewport.ts`), so the first goal is as smooth as the tenth. On the title
  and the endings `makeReady()` does the same.
- **Slow motion** is `show.pace`: after a score, while a super is wound up (`slow` in its file), and all but still for a blink as a big move hits the ball
  (`stop`, eased by `effects.stopped`). Never in a calmer picture. The match takes fewer steps, never different ones, and effects keep to real time.
- **A graphic:** `addGraphic(layer, graphic)` once, then `show()` whenever its state changes. The layer has to
  cover the picture, as `.hud` does, and needs `container-type: size`, because sizes are shares of its width.
  `src/game/hud/hud.ts` does it for the scoreboard, big words and countdown, `src/game/match_start.ts` for "Ready?", and `src/game/ending/ending.ts` for the result.
  `src/game/hud/hype.ts` feeds the combo and the Hype bar. A graphic with `alone` in its file is left out of "All together".
- **Paused:** the browser moves graphics by itself, so whoever shows one has to stop it: `holdWords` in `hud.ts`.

## How a move looks

`effects.moves` in `effects.json` has an entry for each move, by its id, and `src/presentation/match/move_looks.ts` says what each word in it means. No code
knows which move it is. A move without an entry still has the clip and the effects in its own file.

| In the entry | What it does | Drawn by |
|---|---|---|
| `clips` | These take turns, in place of the one in the move's file | `match/player.ts` |
| `act`, `ground`, `land` | Effects at the ball (in place of the one in the file), on the ground under it, and where she lands. `strength` for all three | `match/show.ts` |
| `floats` | Metres the ball rises while she winds up. Only drawn: the match has it at her feet | `floatOf()` |
| `ball` | What the ball draws until somebody has it: `comet` or `rainbow` | `trail.ts`, `rainbow_trail.ts` |
| `mark` | What stays on the ground: `skid`, or an effect such as `scorch` | `show.ts` |
| `lines`, `ghosts` | Streaks behind her, and pale copies of her | `trail.ts`, `ghosts.ts` |
| `ring` | A ring where the move takes her, only for hers | `player.ts` |
| `stop`, `shake` | Seconds that all but stand still, and how hard the camera shakes | `show.ts`, `nudge.ts` |

- The foot or the hand that hits the ball draws a curved streak by itself (`crescent.ts`).
- **Supers** are gold in any team. Everybody near on the other side gets a `!` or `!?` and a shocked face. The ring at her feet has flames as soon as
  Hype is full.
- **The spot under a ball in the air turns gold** when X would head it or volley it right now.
- **Theirs are smaller:** `effects.show.theirMoves`, and time does not stand still for them. It does slow down while they wind up a super, or nobody would see it coming.
- **A calmer picture** has the clips, the comet, the rainbow and the marks. It has none of the slow motion, ghosts, streaks, shaking or big bangs.

## What must stay true

- **The ball is never hidden.** Draw behind it, fade fast, or go somewhere else.
- **Looks only.** An effect uses the `random` it is given, never the simulation's, and nothing in the
  simulation may wait for one to finish.
- **Cheap.** The pitch leaves only a few milliseconds for everything else. Letters are painted once into pictures
  and kept for the next time (`hud.ts` has the match's words painted before it starts), and only `transform` and `opacity` move. [adding.md](adding.md) says how.
- **No sudden flashing.** Big things may land hard, but once. What stays on the screen may drift or sway, never
  blink: the full Hype bar is as lively as it should get.
- The page shows the real thing. If something looks wrong there, change the thing, not the page.

## Files to open

`src/presentation/effects/kick-burst.ts` (small), `goal-confetti.ts` (many pieces),
`src/presentation/graphics/hype-bar.ts`, `src/presentation/library/effect_player.ts`, and
`tools/library/shelves.ts` for how the page shows each kind.
