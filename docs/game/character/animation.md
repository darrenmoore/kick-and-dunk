# How players move

## How it works

- A **pose** (`pose.ts`) is plain data: where the hips are and how each joint is turned. Moves are fractions
  of body height, so one clip fits everybody. All zeros is standing straight.
- A **clip** (`clips.ts`) is a function from `t`, 0 to 1, to a pose. How long it lasts is
  `animation.seconds.<id>`, so timing can be tuned without touching the clip.
- **`keyed()`** (`keyframes.ts`) makes a clip from a few hand-set poses. It rests at each peak and never goes
  past a key: keys close together snap, keys far apart float.
- **`show_clips.ts`** has the poses for the title and for winning and losing. A clip may have `ball`, which says where a
  ball is at each moment, in body heights; only [the showcase](../showcase/README.md) draws it, a match has its own ball.
- **`party_clips.ts`** has the dances and tricks for the endings: robot, chicken, floss, a knee slide, a backflip. A dance has to
  read from across the room: move the whole body and hold the arms wide, because small turns of the hips look like standing still.
  `goal_dance.ts` puts the ones that suit a goal in turns, and `match/player.ts` dances them after a score, turned to us.
- **`move_clips.ts`** has one or more clips for each move: `rocket`, `bicycle`, `header`, `headerDive`, `megaDunk`, three slams, two jump shots, two
  dodges and `rainbow`. `touches` says what meets the ball (`foot`, `head`, `hand` or `hands`), so that `match/player.ts` can lean her to it, up to
  0.9 metres. All the clips of one move meet it at the same share of their length, which is the `contact` in the move's file. Which clips a
  move has is in [`effects.moves`](../library/README.md#how-a-move-looks), and they take turns.
- **`dash`** is the run with the arms swept back, for a Wall Run.
- **`wave()` and `sway()`** in `keyframes.ts` are for poses that breathe rather than move from key to key.
- **`STANCE`** is the ready pose. One-shot clips start and end in it, so they join idle and each other.
- **The floor** (`floor.ts`) works out how high the hips must be for the lowest part to rest on the ground.
  `aboveFloor()` pushes a body up, never down, so jumps are left alone. `skeleton.ts` then corrects every
  pose for this player's build, head and hands.
- **The animator** blends from whatever is showing, even half way through another blend. Looping clips carry
  on if asked for again; one-shot clips start over.

## Add a clip

1. Look at `sprites.png` in `docs/build/active/initial/` for the pose. Pick the one moment that tells the
   story and build the rest around it.
2. `content/config/animation.json`: its length in `seconds`, and a height in `leap` if it leaves the ground.
   The typecheck fails without the length.
3. `clips.ts`: write the function and add it to `clips`. `jump` is a good one-shot to copy, `run` a loop.
   - A one-shot starts with `{ at: 0 }` and ends with `{ at: 1 }`.
   - A loop must end in the pose and at the speed it began.
   - Joints you leave out of a key go to `STANCE`, not to where the last key had them, so a joint named in
     one key and not the next twitches. Name it in both, or share a set as `CROUCH` does. When spreading a
     set, whatever comes later in the key wins.
   - Leave out `air` and the body rests on the ground, so give it on every key that is off the ground.
     `air: 0` is standing height, even for a body lying flat.
   - Follow the signs in `pose.ts`: sideways and turning angles swap sign between left and right. It leaves
     out three things. `z` above 0 on `spine`, `head` or `turn` tips to the player's right. `z` on an elbow
     swings the forearm the same way as `z` on its shoulder. A joint applies its own `z` first, then `y`,
     then `x`.
4. Keep hands out of the head. It is huge: an arm is shorter than the head is wide, and an arm straight up
   disappears into it. Swing it outwards and tip body and head away from it, as the top of `dunk` and `REACH`
   in `dive` do. The tightest body is the slimmest build with the biggest head, not the middling one you are
   looking at. Height makes no difference, because everything grows with it. No test checks this, so
   [measure it](checking.md).
5. Run `npx vitest run animation`. Every clip in the list is tested without adding anything: loops join, and
   one-shots start and end like idle.
6. The character tool and [the library](../library/README.md) have a button for it already. The library can
   slow it down and stop it at any moment. Watch it at full speed, then make a
   [contact sheet](checking.md). Then see it in Game view.
7. For the match to play it, it has to belong to an action: [../engine/adding.md](../engine/adding.md#a-player-action-with-its-clip).

## What the game must know

- **Clips play on the spot.** The simulation decides where a player is; put that on `root`, never on the hips,
  which every pose overwrites.
- **Some clips lift the body themselves**, by `animation.leap` in body heights. In a match the simulation raises
  whoever jumps, so `createAnimator(setPose, true)` tells jump, catch and dunk to leave their own height out. A
  new clip for something the simulation lifts has to use the `lifted` it is given, or the height counts twice.
- **A move is led by the match, not by the clock.** Its clip goes to `contact` as `move.through` goes from 0 to 1, and to its end from there, so a slider for the
  wind-up needs nothing here. If the move is over first, the clip is seen to its end while she stands, and before she dances.
- **The dive also slides sideways** by about a third of a body height and comes back by the end. The rest of
  the distance has to come from the simulation.
- **The dive goes to the player's left.** `mirrored(pose)` in `keyframes.ts` makes the other side. The animator knows
  nothing of it: `player.ts` turns each pose round on its way to the body.
- **Match the run to the real speed**, or feet skate. One loop covers `animation.stride` body heights, so the
  speed to give `update()` is metres a second, times `animation.seconds.run`, over stride times height. Measure
  the stride again after changing the run: it is how fast the planted foot moves back.
- **Contact moments** are `animation.contact`, as a share of the clip. The simulation sends the ball off at
  the start of the action, so `src/presentation/match/player.ts` starts these clips there.
- **A move gives way to the run** after `animation.followThroughSeconds` if she is moving, because legs that
  are not running skate. A tackle, a stumble and a dive move the whole body and are seen to their end.
- **The ball is drawn at the hands, not where the simulation has it.** `reachRoundBall()` in the same file
  brings the arms in or out to fit the real ball on any body, so a clip only needs hands that are level.
- **Clips never decide anything**, so that a match comes out the same with no screen. Read `finished` to
  choose the next animation, not to end a move or score.
- **Nothing returns to idle by itself.** A one-shot holds its last pose until you `play()` something else, as
  `tools/character/stage.ts` does. A looping clip, `celebrate` included, is never `finished`.
