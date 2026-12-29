# 040 Teams and AI

Five against five, with the computer playing everyone who is not a person.

**At the end:** a full pitch of players who spread out, pass, shoot, defend and make mistakes.

Read first: `docs/game/engine/`, `docs/game/moves/`.

## Steps

- [ ] Three a side, then five. 029 has one player and a keeper each, and the AI they use
- [x] Keepers that guard the hoop as well as the goal (029)
- [ ] Teammates that find space and call for the ball. Finding space is there (`place()` and `open()` in `outfield.ts`); calling
      is not
- [ ] Switching to the best-placed teammate, with a marker and a ring. With two people on one team,
      never to the one the other is playing
- [ ] Any mix of people: one against the computer, two together against it, or one on each team.
      `createBots()` already takes a list of people; the input and `setup.ts` know only one
- [ ] A debug view of what each player is trying to do. The words for it are there: `notes()` in `ai/bot.ts`
- [ ] `docs/game/ai/` kept right: playing as a team, how to add a behaviour, how to read the debug view.
      How a bot thinks and how to add a behaviour are written

## Left out

A separate AI tool: the debug view goes in the game.

## Done when

- [ ] 100 fast matches finish with no errors, no stuck ball and goals at both ends
- [ ] Players do not all chase the ball
- [ ] She can win on easy (owner)
