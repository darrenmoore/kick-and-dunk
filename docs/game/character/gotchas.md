# Gotchas: players

## Hair, face and shirt

**Dots and dashes round the nose, fringe or collar.** The dark line round a part lies almost on the part behind and comes
and goes. `characters.look.outline.sink` pushes lines back until they are either there or not. Too much loses the lines
between arms and shirt.

**Bits of hair show under the front of a cap or band.** Fringes end just below the rim, so hair let out again
there shows as cut-off stubs. `pressedBy()` keeps hair at the front inside the head (`INSIDE`), deep enough
to hide its outline too. Keep that when changing it, and check ponytail, pigtails, long, bun and mohawk.

**Cap and "Goggles up" together look messy.** The cap's gap is drawn further out than the raised lens, so it
shows on top. Known, not fixed. The lens and rim would have to sit further out than the cap.

**Dreads look like a lampshade from behind.** They hang to nearly the same length all round. Known, not
fixed. They need uneven lengths swept backwards.

**A white dot next to the number, or skin colour creeping in at an edge.** The parts of the picture bleed
into each other when a player is drawn small. `MARGIN` in `artwork.ts` prevents it, and is worked out from
the size of the white corner. Do not shrink it.

**Pale skin comes out yellow in the sun.** Light above 1 is cut off for red and green before blue. `createToon()` in `materials.ts` goes back to the
painted colour there instead, for skin and kits alike. Anything that draws a player with another material needs the same. Look at Haru in
`/?campaign=hello&at=japan` after changing the light.

## Body

**Changing `characters.proportions` breaks more than it seems.** It moves the joints of every clip, while the
shirt and socks in `body.ts` have sizes of their own. Look at every clip again afterwards.

**Live tuning of `characters.*` does nothing, or feet leave the ground.** A model takes its sizes and colours
when it is built; only the floor reads proportions live. Build a new model after changing them.

**A leg or shirt pokes through in a deep bend.** Hips and knees bend a long way in `CROUCH`, the wind-up and
landing of a jump. Look at that pose, not only at idle.

## Movement

**Hair, hat or shorts go into the ground in a dive.** `floorHeight()` knows only the head as a ball, the
seat, hands, knees and feet. It leaves out hair, peaks, shoulders and the outside of the hips. A pigtail dips
in deepest, and hips a little on everybody. The side ponytail stays clear in a dive to the left but dips in
when mirrored, so check both. Known, not fixed.

**A full spin or somersault fails the "starts and ends standing like idle" test.** A whole turn is not the same number as none. Wrap the clip in
`turnedBy()` as the ones in `move_clips.ts` are: it keeps `turn` between half a turn one way and the other. The animator goes the shortest way round
from there, but only for `turn`. The joints are still blended as plain numbers.

**An arm cuts through the body between two clips.** Same reason: the blend takes the straight line between the
numbers. Keep angles for similar poses close together, not a turn apart.
