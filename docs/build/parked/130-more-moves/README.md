# 130 More moves

> **Dropped by the owner on 29 December 2026.** No screen to swap moves: nobody knew how to do the first ten, and one button must not change what it does. What the moves are like is still useful, because countries may teach some of them one day (140).

New tricks, dunks, supers and goal dances, opened with coins and chosen by her.

**At the end:** she opens Tornado Turn, tries it on the practice pitch, and spins round a defender in the next match.

Read first: `../../parked/README.md`, `docs/game/moves/`, `docs/game/character/animation.md`, `docs/game/coins/`. Picture:
[my-moves.png](../../parked/pictures/my-moves.png).

030 comes first and is not built yet. It decides what a move's file looks like. Where this page and
`docs/game/moves/` disagree, believe that one and correct this.

## Still three buttons

Each moment in play has one move, and she picks which. A new move takes the place of another; it never adds a button.

| The moment | Button | Free, from 030 | New |
|---|---|---|---|
| Somebody in your way | C | Rainbow Flick | Tornado Turn 100, Through the Legs 100, Moonwalk 200 |
| Ball in the air | X | Bicycle Kick | Scorpion Kick 200 |
| Close to the hoop | X | Slam Dunk | Windmill Dunk 100, Backflip Dunk 200 |
| Super kick | C, Hype full | Rocket Kick | Banana Kick 400 |
| Super dunk | C, Hype full | Mega Dunk | Team Animal Dunk 400 |
| When you score | by itself | Jump for joy | Robot 50, Cartwheel 50, Air Guitar 50, Chicken Dance 50, The Worm 100 |

With nobody in the way, C still flicks the ball up into her hands. That is the only way to the hoop, so no move may take
its place.

## What they do

- **Tornado Turn:** spins right round with the ball, and the defender runs past.
- **Through the Legs:** the ball goes between their legs, and she runs round to meet it.
- **Moonwalk:** slides backwards with the ball. The defender looks one way, then the other.
- **Scorpion Kick:** dives forward and heels the ball over her own head at the goal.
- **Windmill Dunk:** a big circle with her arm on the way up. **Backflip Dunk:** a flip, then the slam.
- **Banana Kick:** bends round the keeper with a yellow trail.
- **Team Animal Dunk:** a huge glowing wolf or dragon, from the team's badge, leaps up with her.

## Steps

- [ ] The moments as a list, and the chosen move for each in `MatchSetup`, for each person and not for each player. When she
      switches to a teammate (040), that one does her moves and her dance. The simulation is told which moves a person has,
      and knows nothing about coins or locks
- [ ] Her choices, kept in her profile (085)
- [ ] Goal dances first: only an animation each, nothing to balance, and the quickest to make her laugh
- [ ] The My moves screen: the moments on the left with their real keys, the player doing the move, cards underneath.
      The player does each move as soon as the blue ring is on its card, so she can choose without reading.
      It says whose moves they are, and two people swap, as in My player (120)
- [ ] "Try it": the practice pitch with that move and one slow defender, locked or not. Back returns to the same card
- [ ] The eight moves, one at a time, each tuned at `/tools/moves/`, with its own sound and effect
- [ ] An opened move goes straight into its place, and the dialog's yellow button is "Try it now"
- [ ] `docs/game/moves/`: the moments, how to add a move to one, and how to lock it

## Left out

More buttons, making moves stronger, and moves that need a teammate, such as an alley-oop: a good idea for after 040.

## Decisions

- **Different, not better.** A new trick beats a defender about as often as Rainbow Flick, and a new super scores about as
  often as Rocket Kick or Mega Dunk. Otherwise whoever has opened more wins, and that is no fun for the other one.
- The computer uses the free moves only, so nobody loses to something they have not got.
- Two people each use their own moves, from what they have opened themselves.
- A dance is over when play starts again, and any button stops it. It never holds up the kick-off.

## Done when

- [ ] Every move works in every arena there is, at the lowest gravity too if 110 is done, and none leaves the player stuck
- [ ] Tests cover: the chosen move is the one that happens, also after switching to a teammate, C still flicks the ball
      up, and a locked move cannot get into a match
- [ ] Over 100 fast matches, a team with new moves wins about as often as one with the free moves
- [ ] She can say which move she wants next, and why (owner)
- [ ] A goal dance gets a laugh (owner)
