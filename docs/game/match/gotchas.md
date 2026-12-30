# Gotchas: from the title to playing again

**A test match never ends.** Level at the end of time means golden goal, which goes on until somebody scores. Against `hard`,
doing nothing ends it soonest.

**A goal that is worth nothing still counts as one.** With 0 `points` it stops play, brings a kick-off and shouts "Goal!". In golden
goal it even ends the match, as a draw. A type where goals do not count needs a rule for that, not only a 0.

**She is somebody else than you expect, or the match is another kind.** Arcade remembers on this computer, for the title, the tour and practice too. For a check
put `player`, `against`, `arena`, `match` and `difficulty` in the address, or remove `kick-and-dunk.arcade` from the browser's storage.

**Two matches a page load apart are the same.** `seed` in the address counts for a rematch too. Without it each match differs. The endings
still differ, because they depend on what this computer has seen.

**The time stands still although nobody paused.** It does after a score, during a kick-off and while the last shot is on its way.

**A script waits for a match that never begins.** It has to press something first: `pressToStart(page)`, see [README.md](README.md#a-match-waits-for-a-press).

**Something you put on the pause card or an ending cannot be chosen with a gamepad.** Only one menu listens at a time. Close
the one before with what `openMenu()` gave back, and open yours after its buttons are on the page.

**Space or the gamepad does not press a button on an ending.** She uses both in play, and tapped the whole ending away before she had seen it. They
count once she has pressed nothing for a moment (`ending.stillTapping`). Enter and the mouse work as soon as the buttons light up.

**Words or a countdown go on moving behind the pause card.** The browser moves them by itself. `holdWords()` in `hud.ts` stops the ones
it knows. Only those that are still going: `play()` on one that is over starts it again, and GOAL! came back after a pause.

**Her face is hidden on an ending.** The score is above it and the buttons are below, and she jumps. After moving a camera or a player, run
`npx vitest run ending`, which looks at every moment of every party.

**An ending has no cloud, rain or rainbow.** Fireworks in Settings is turned right down, or the picture is a calmer one, which
leaves out the rain.

**A party stutters the first time something goes off.** The effect was made while she was watching: `needs` in the party says how many. The
test counts them with everybody there, so a party that sets off more for a bigger team has to be counted that way too.

**A picture in an ending flickers against the floor.** Two flat things so close that the graphics card cannot tell which is in front. Lift it to 3 cm
and give its material `polygonOffset`, as `disco-floor.ts` does.

**The players at the end are not the ones on the title.** Both stand on `nightStreet()`, but the title has its own list by id, and
an ending has whoever was in the match, and more of her team who run on.

**A menu is broken, but only after a match.** The styles of a match load with the first one and stay, so a plain class name in them, such as
`.picture`, also reaches the cards in the menus. Start every rule there with something only a match has, and look at a menu once more after a match.
