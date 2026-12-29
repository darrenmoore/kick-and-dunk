# 001 Character tool

One simple page for making the players. Simple enough that she can make herself and her friends.

**At the end:** open `/tools/character/`, pick hair, colours and a number, press Run or Kick to see it
move, press Save, and the player is there after a reload.

## The page

A big 3D view of the player, a row of saved players, and one short panel:

- Name, shirt number, team (blue or red), player or keeper
- Hair style and colour, skin colour, extras (cap, headband, goggles)
- Height, build, head size
- Buttons for each animation, and a "Game view" button that shows the player at the size and angle of
  `game-screen.png`

## Steps

- [x] A player built from simple shapes: big head, chunky shoes, bold hair, readable from far away
- [x] The panel, changing the player live
- [x] Animations in code: idle, run, kick, jump, dunk, dive, stumble, celebrate
- [x] Save, load and copy players, stored in `content/characters/`
- [x] The ten players in `game-screen.png`: four outfield and one keeper for each team
- [x] One browser smoke test: change a colour, save, reload, still there
- [x] `docs/game/character/`, `tools/` and `content/`: how they work, how to add to them, gotchas

## Left out

Everything else in `config-tools.png`: the keyframe timeline, animation graph, materials, LOD, rig and
collider editing. Speed and other stats wait for 020, where they can be felt.

## Pictures

`../../active/initial/intro.png` and `win-loose.png` for faces, hair and proportions; `sprites.png` for poses.

## Decisions

- Shapes made in code first. Players are small on screen, so silhouette and colour matter more than
  detail. Look again at real 3D models once a match is playable.

## Done when

- [x] A saved player looks the same after a reload
- [x] Blue and red, and players and keepers, are easy to tell apart in Game view
- [ ] She has made a player herself (owner). On the list in `../../active/initial/PROGRESS.md`
