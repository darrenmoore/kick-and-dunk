# Gotchas: moves

## The rules

**The hint says one thing and the button does another.** A rule found out too late that it could not do it. Ask that in `fits()` of the moment, with the
same function from `places.ts` that the rule uses.

**A move stops as soon as it starts.** The rule called something that calls `begin()`: `jump()`, or `lunge()` without its last argument. Use `lift()` to go up.
`begin()` ends a move on purpose, because that is what lets a stumble or a kick-off end it.

**It works in Node and not in the browser, or a saved game goes another way.** `Math.sin`, `Math.atan2`, `Math.pow` and `**` may differ in the last digit.
Use `x * x` and `src/core/trig.ts`.

**A ball nobody can take.** `onlyFor` keeps others off it, for a flick. It always has a time on it: without that, a ball flicked over the fence would be hers for
ever.

**She gets the ball at her feet as she takes off for it.** A plan that flies to a ball in the air says `meetsBall`. Until it acts she takes no ball, and the end of the
match waits for her.

**A move works on the page and not in a match.** Look at `moves` in the setup: another move with the same moment comes before it in the list, or the
team does not have it. Keepers do no moves by their own goal.

**A press does nothing.** During the wind-up it is kept for afterwards. After that, with the ball, any other button ends the move and then does what it always does,
but the button of the move itself does not, or pressing it again and again would cut it short.

**A move starts though `can` showed nothing a step before.** A button pressed a moment too soon waits for its move. It never starts another move than the one shown.

**A tackle wins the ball just after a flick.** On purpose, she is only safe for `flick.safeAfter`. A move that cannot be answered is no fun with two people.

## Combo and Hype

**Playing against the wall does not count.** She has to get the ball at least `passed.countsFrom` metres from where she passed it. Otherwise
standing at the wall and holding both buttons would fill the bar.

**The bar is missing.** That team has no moves in the setup. In a saved game that is only looked at there is none either.

**A super gives no `trick` event.** It is what the bar is for. Listen to `move`, or to `goal` and `hoop`, which say in `move` what made them.

## The page

**The other person is gone.** With "Stands still" he is left out of a move that has nobody in the way, because the camera keeps everybody in the picture and would be
further off. With Walks, Tackles or a friend he comes from behind her.

**"From here that button does a …"** Another moment that comes first in the list fits as well, mostly because a `reach` has become too long.

**It says "goes in" less often than in a match, or more.** It is always from the same few metres, against a keeper who has only just begun to look. Good for
comparing two numbers, not for saying how strong a move is in play. For that there is `scripts/matches.mjs`.

**A slider is not there.** That number is 0 in the file, which means that the move does not use it. Write another number in the file by hand.

**A saved number does nothing in the game that is open.** Refresh it. Saving never reloads a page on purpose: [tools](../tools/gotchas.md#reloads).
