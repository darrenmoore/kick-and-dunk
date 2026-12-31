# Adding an effect or a graphic

File names are lower-case words joined by dashes. The name is how it is asked for: `play('kick-burst', …)`.
Look at `sprites.png`, `mega-dunk.png` and `rocket-kick.png` in `docs/build/done/initial/` first.

## An effect

1. Copy the nearest one in `src/presentation/effects/`: `kick-burst.ts` for something short in one spot,
   `goal-confetti.ts` for a lot of small pieces. Sparks and paper that fly come from `createSparks()` and
   `createPaper()` in `effects/shared/`, and rain from `createStreaks()`: the graphics card works out where each one is, so a thousand cost no script.
2. Put its numbers in `content/config/effects.json`, under its name: how long, how big, how many. Read them
   with `cfg()` inside `draw`, not at the top of the file.
3. `label` is what the page calls it. `shownAt` and `closeUp` only say how the page shows it.
4. `build()` makes the shapes, around 0,0,0. It runs once and the result is used many times.
5. `start(look)` runs before each playing: take the colour and strength, and choose new random numbers.
   `strength` 0 should still be seen.
6. `draw(age)` puts everything where it is after that many seconds. For something thrown, use a formula, as
   the confetti does, not a speed added up frame by frame.
7. It must be big on the very first picture, because it answers a button press, and gone by `seconds()`.

What it may cost: up to about three draw calls, which means the shared sparks or paper for all the little pieces
and not a mesh each. Leave pieces out when `quality` is `low`. Large see-through layers cost more than many
small pieces.

**Dust and other see-through things near the ball** go through `behindBall()` in `effects/shared/behind_ball.ts`. It leaves a hole as big as the
ball wherever the ball is. Drawing them before the ball does not work: the pitch is drawn after everything solid, and would cover them. On the
page there is no hole, because only a match says where the ball is (`keepClear()`). Cartoon dust and little stars come from `createPuffs()` in
`effects/shared/puffs.ts`: one dark line round the whole bunch, in one draw.

Whatever goes off at the ball itself, sparks included, needs it. If the ball is drawn somewhere else than where the match has it, tell `keepClear()` the place where it is
drawn (`close_calls.ts`).

**An effect with a direction** is made along +X, as `rocket-blast.ts` and `scorch.ts` are, and `playNamed()` in `show.ts` turns it the way the ball goes. If
a part of it must face the camera, take that turn off again first, as `hoop-slam.ts` does. Without that it was seen on one side of the pitch only.

Something that follows a player or the ball for as long as it moves has no end, so it does not fit `Effect`. The ball's
trail is `src/presentation/match/trail.ts`, drawn by the show, and so are the wind behind somebody (`wind.ts`), the marks from her shoes
(`skid_marks.ts`) and the word (`small_word.ts`). They are not on the page.

**For an ending** ([endings.md](../match/endings.md)) an effect can be a whole thing that stays, such as the bus or the balloons:

- Its numbers are in `ending.effects.<name>`, and `seconds` is long, 600.
- `createMany()` in `effects/shared/many.ts` puts a hundred of the same thing in two draws, dark line included. Each is placed by a formula
  from `age`, so that any moment can be asked for: falling and bouncing is `bounced()` in `ball-shower.ts`.
- `outlined()` gives one bigger thing the dark line that the players have.
- `picture` in the look says which picture: `sky-picture` knows `star`, `heart`, `crown`, `ball`, `number-7` and `badge-wolf`, and `giant-ball` knows
  `basketball`. New ones for the sky are drawn in `effects/shared/pictures.ts`.
- To have somebody hold it or stand on it, the showcase carries it along: `follow` in [../showcase/README.md](../showcase/README.md).

## A graphic

1. Copy `hype-bar.ts` for something that stays and changes, `big-words.ts` for something that comes and goes.
2. Wrap it in `defineGraphic<State>()`. `samples` are what the page offers. Each is a list of
   states shown about a second apart, so make the first one a change worth seeing: it is also the one in "All
   together". Include the extremes: empty, full, the longest words.
3. `place` is where it goes in a match. For a new place, add a class to
   `src/presentation/library/graphics.css`. Do not set a position in the graphic's own CSS.
4. Measure in `em`, with one font size at the top in `cqw`, a share of the picture's width. An SVG needs only its
   width in `cqw`. For big letters use `createLettering()`, which paints the edge, backing, rim and face into
   pictures once. Give it `pixelsPerEm` for letters that are seen small.
5. Move it with CSS animations or `element.animate()`, never `setTimeout`: the page can only slow down and
   stop what the browser itself is animating.
6. Make a glow from a few wide faint lines or a gradient. `filter: blur` or `drop-shadow` on something that moves
   is worked out again for every picture, on top of a 3D game. Move whole elements with `transform`, `scale` and
   `opacity`, which the graphics card does alone. Something moving inside an SVG has the whole SVG drawn again
   each time, so anything that never stops gets an SVG or element of its own, as the scoreboard's flames do. Do not
   animate `opacity` on a parent with moving parts in it, or give moving parts a `clip-path`: each is drawn
   somewhere else first. Measure with `node scripts/library-fps.mjs`.
7. Names in an SVG (`id`) are shared by the whole page: make them different for every copy, as `hype-bar.ts` does.
8. Give it a calm version (`isCalm()`: her setting in the game, what the computer asks for elsewhere). It must make
   sense with no movement at all. For movement that never stops, set a `calm` class in `show()`, because she can
   change the setting in the middle of a match.

## A team badge

One file in `src/presentation/badges/`, named as in the team's `badge` in `content/config/teams.json`. Draw half a
face with `mirrored()`, about 100 across, and use the classes in `badge.ts` instead of colours, so that any team
can wear it. See it on the Scoreboard.

An animal that is best from the side, as the eagle, is drawn whole and looks to the **left**: the others are on the right of the board, so
it looks at the score. Draw the dark shape of everything first, then a few big parts with gaps between them. The gaps are the lines, and are
all that is left at the size of the scoreboard. A white team needs something red or gold in it, or it is a white patch. `transform` works
only for `mirrored()`: the picture in the sky (`effects/shared/pictures.ts`) knows no other.

## A new tab

Write a `Shelf` in `tools/library/shelves.ts` and add it to `shelves` in `main.ts`. `Exhibit` there says what it has
to be able to do.

## A piece of a menu

The Menus tab shows `/tools/pieces/`, a page of its own, because the CSS of the menus would change the tool as well. The names and states are in
`tools/pieces/list.ts`, and how each is made in `main.ts` there. The rules are in [../style/](../style/README.md#where-it-is-made).

## Look at it

The address goes straight to one thing, one choice, one view and one moment:

```sh
node scripts/screenshot.mjs "tools/library/#effects/kick-burst?pick=red&at=0.1" kick --wait=2500
node scripts/screenshot.mjs "tools/library/#graphics/everything?view=game&at=2.4" together --wait=3500 --size=1672x941
```

- `pick` is the id or name of the choice under the list, `at` is in seconds, and `view=game` is the match's
  own camera. Leave out what you do not need.
- Take the start, the middle and just before the end. Always look in Game view too: what looks huge close up
  can be tiny there.
- Try both team colours, on grass and against the dark fence.
- Then watch it at full speed, and with Slow. Pictures say nothing about timing.

`npm run test:e2e -- library-tool` opens every item with its choices (for effects only two teams' colours), so a new one needs no test of its own.
Then ask the owner to look: they decide whether it is right.
