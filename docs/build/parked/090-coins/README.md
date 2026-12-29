# 090 Coins

> **Dropped by the owner on 29 December 2026.** Everything in the game is open from the start. Kept only in case they change their mind.

Playing earns coins. They burst out of the goal, are counted up after the match, and are there tomorrow.

**At the end:** she finishes a match, win or lose, and watches her coins drop into her purse one line at a time.

Read first: `../../parked/README.md`, `docs/game/match/`, `docs/game/moves/`, `docs/game/profiles/`, `docs/game/audio/`.
Pictures: [after-a-match.png](../../parked/pictures/after-a-match.png),
[after-two-players.png](../../parked/pictures/after-two-players.png).

## What earns coins

| For | Coins |
|---|---|
| Playing a match to the end | 20 |
| Each point her team scores | 5 |
| Each trick that counts in a combo | 1 |
| Winning | 20 |
| Each person's very first match | 100, as a present |

An easy win with 8 points and 12 tricks is 92. A loss with 4 points and 8 tricks is 48. The present is the last line
after the first match, "A present! +100", and is enough for Sunny Beach (100). So the first thing she learns about locks
is that they open.

## Steps

- [ ] `content/config/coins.json`: the numbers above
- [ ] A purse for each person, in their profile (085)
- [ ] Counting: a listener for the match's events, beside the sounds and effects, that adds up points and tricks
- [ ] Coins burst out of the goal or hoop when a person's team scores: a new effect, with the coin and what it earned: +5
      for a goal, +10 for a hoop, +15 for a long one
- [ ] The end of the match: one line for each kind, each with a sound a little higher than the last, then the total flies
      into the purse. With two people, a panel each, side by side, counting at the same time
- [ ] Rematch, with Main menu under it. Presses in the first half second are ignored, because she is still pressing from
      the match. After that, a press while it counts finishes the counting, and the next one chooses
- [ ] "Most points ever!" and "Longest combo ever!" on that screen, when it is true for that person
- [ ] Coins under each face in "Who is playing?", and beside the faces on the title screen
- [ ] In the combo pop-ups, change the made-up "+100" to the coins a trick earns, with the coin picture
- [ ] For checks: `?coins=500` in the address starts with that many and saves nothing
- [ ] Run 100 fast matches with the script that stands in for her (029), taught to do tricks as well, and write down here
      what a match really earns. Then set the prices from that
- [ ] `docs/game/coins/`: what earns coins, how to add a way to earn. Gotchas

## Left out

Anything to spend them on (100). Coins in practice: it has no end, so there is nothing to count up.

## Decisions

- **Two kinds of number and no more:** the score, and coins. Coins always have the coin picture beside them. That is
  why the "+100" has to go.
- **The simulation knows nothing about coins.** It says what happened, as it does for sounds. Coins can never change
  a result, and a match in Node has none.
- **Stopping halfway keeps what she has earned so far.** Only the 20 for finishing and the 20 for winning are missed.
- **Each person earns their own.** Points count for everybody on the team that scored, tricks for whoever did them. Two
  people on one team both get the win.
- A purse always has a face beside it, so nobody wonders whose coins they are.
- **What is saved** is every coin ever earned, and what each opened thing cost. The purse is the first less the rest, so
  it cannot disagree with what she has opened, and changing a price later changes nothing she has already bought.

## Done when

- [ ] Tests cover: each way to earn, stopping halfway, a draw, and two people on one team and against each other
- [ ] Tests cover: coins survive a reload, and the present comes once for each person
- [ ] A match comes out the same with and without coins being counted
- [ ] The coins never hide the ball
- [ ] Losing still feels like getting something (owner)
