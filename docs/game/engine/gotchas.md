# Gotchas: the engine

## The match

**The same match comes out differently in a browser.** `Math.sin`, `cos` and `atan2` are rounded differently in Node
and in Chrome, and every bounce makes the difference grow. In `src/simulation/` use `src/core/trig.ts`; a test looks
for the others. In a script that compares two matches, the commands must not be made with them either.

**A tuned value is still there after "Stop playing".** `setCfg()` lasts as long as the page, not the game. Anything that
has to know what the file says must remember it once for the page, as `inFile` in `src/game/tuning/sliders.ts` does.

**A changed arena, or a new number for the backboard, does nothing.** The walls and everything to bump into are worked out
once, in `createMatch()`. Start another match.

**She has an action but the picture shows her running.** Two reasons. `animate()` in `presentation/match/player.ts` does
not mention the action, or she is moving, and then the run takes over after a moment on purpose, because standing
legs would skate.

## The ball

**A ball thrown at the hoop goes through the rim and the board.** On purpose, on its way up only (`rising` in
`ball.ts`), or she could never score from right underneath. On its way down it hits everything.

**The ball comes flying back out of the net.** Low bounce is not enough: the sloping net then rolls it out. A net has to
take its speed in every direction, which is `ball.netKeeps`. The walls round the inside of a goal count as net too;
`world.ts` decides that by where they are.

**A ball resting on the bar or in a corner disappears and comes back in the middle.** It stopped where nobody could reach
it (`isLost()` in `match.ts`). If that happens somewhere she *can* get to, `canBeReached()` in `world.ts` is wrong.

**A ball touches two things at once and says the wrong one.** `forBalls` is tried in order, so what sticks out goes
before what it sticks out of.

**She runs straight through something thin at the height of her waist.** Players are tested only at their feet and the top
of their head (`keepOut()` in `player.ts`). Whatever should stop her has to be as high or as low as one of them.

**The ball never goes over the walls, though they are drawn with a top.** They have none in play. `walls.height` is only
how high "Show walls" draws them.

## Taking and holding

**Pass does nothing much.** There is nobody that way and no wall near enough, so she keeps the ball. Her own keeper counts only
if she looks nearly straight at them (`aim.keeperCone`), they are near (`aim.keeperNear`), and no opponent is close to the way
there (`aim.keeperRoom`). A wall counts only within `wallPass.near`.

**A ball off the wall does not go the way she faces.** On purpose. With the arrow keys she is often half turned to the wall, and
the ball would be gone. `pass.ts` tries a few ways, up to `wallPass.lean` to each side, on a copy of the ball, and takes the one
that comes back best to where she is going.

**A ball off the wall bends towards her.** Also on purpose. She may let go or turn round just after the press, and then a true
bounce went to an opponent or into her own goal. So `bringBack()` in `pass.ts` turns it on every step of its way back, until she
or somebody else has it. Only for a wall pass, never for a shot.

**She jumps for the ball and it goes to her feet.** Only a jump with X catches, and only a ball above about half the height
of her hands. A lower one goes to her feet even in the air, or a press a moment too soon would carry her over it.

**The ball in the picture is not where the state says.** While it is held in the hands it is drawn between the hands,
which are somewhere else on every body.

**A press does nothing just after Play or "Carry on".** A button that was already down is ignored until it is let go, or
the one that chose Play would shoot as well. Running faster is the exception, like the arrows: held down, it just goes on.

**A gamepad does nothing.** Only pads that the browser reports with its "standard" layout are used. On others the buttons
are in another order, and some have a stick that is always pushed.

## Drawing

**A part of her shines through her own body.** The faint copies that show her and the ball behind a post depend on the
order of drawing: arena, then her faint copy, then her body and the ball (`OVER_OTHERS` in `presentation/match/marks.ts`).

**A player slides or teleports to the kick-off.** The simulation puts everybody back in one step. In the picture they run
there (`glide.ts`), and a ball that moved further than a step can carry it is not drawn in between.

**Something see-through has specks along its edge.** `alphaToCoverage` needs the canvas's own smoothing, which is off:
edges are smoothed afterwards in `smooth_edges.ts`, because the usual way cost nearly half of every frame.

**The picture gets a little softer in the middle of a match.** The computer was too slow for all the dots, so `keep_up.ts`
draws fewer: `effects.keepUp`. It never goes back up by itself, only when it did not help.

**The game stops for a moment the first time something is seen.** It was not in the scene when `prepare()` drew everything
once. Make it at the start and hide it. Big things in HTML have the same trouble: the first "GOAL!" held everything up for a
quarter of a second, so `play.ts` shows it once behind the loading picture. Look for a stall with a `long-animation-frame`
observer, and find whose it is by hiding one thing at a time.

## Working on it

**Settings you just wrote in `game.json` have gone.** Somebody else saved the whole file from an older copy: another agent,
or an editor. The panel's Save keeps other changes, but writes the file out in long form and reloads every open page. Read
the file again just before you change it, and look at it once more at the end.
