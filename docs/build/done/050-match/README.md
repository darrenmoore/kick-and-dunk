# 050 Match

**Finished 2026-12-30.** What only a person can say is in [qa-1](../../active/qa-1/README.md).

The rest of the match, laid out like `game-screen.png`. 029 made the title screen, the clock and the ending;
this adds choosing what to play.

**At the end:** a complete match she can start, play, finish and play again on her own.

**Where we are,** 29 December: she can choose, play, finish and play again. The others have names now, there is no
mini-map, and the clock has its tests. Only checks by the owner and by her are left, in [qa-1](../../active/qa-1/README.md).

Read first: `docs/game/engine/`, `docs/game/library/`, `docs/game/style/`, `docs/game/content/` (match types).

## Campaign and Arcade

The title screen offers two ways to play (065 has the whole idea). What this folder makes is **Arcade**: one or two people,
every move, and any match they like. 065 adds **Campaign**, for one person, and starts its matches in the same way, so keep "which
match" apart from the screen that chooses it. Both are on the title now.

## Steps

- [x] Set Up Match, opened from the title screen that 029 made: who she is, against whom, arena, match type, difficulty. The choices come from
      `content/config/match-types.json`, the teams, players and arena files, so new ones appear by themselves. Players a side and length have no button of
      their own: the match types cover them. How it works: `docs/game/match/arcade.md`
- [x] Who is playing: one, two together, or two against each other (100). A better screen for it is 086
- [x] Balance for three and five a side. A clumsy script wins 89, 55 and 18% with three, and 85, 56 and 14% with five, on easy, medium and hard. It was 91, 74 and
      64%, and 99, 94 and 84%. Nobody got faster. How: `withFriends` in `docs/game/ai/`
- [x] Remember the last set-up on that computer
- [x] Two people against each other: a winner's screen that cheers one and is kind to the other (100), with the new end screen of 038
- [x] A Hype bar for each team when two people play each other (100)
- [x] A mini-map, if five a side needs one: asked, and not now. See Decisions
- [x] Names over the other players (029 left this): small ones, that make way for everything else. How: `docs/game/engine/README.md`, "Names over the others"
- [x] Picking up a gamepad halfway through, when she is alone: both always work, and the hints change to what she used last. With two, each keeps what they
      joined with
- [x] A browser test that plays a match through to a rematch (029: `tests/e2e/match.spec.ts`)
- [x] `docs/game/match/`: the set-up screen, the flow from title to rematch, and adding a match type, an ending and a menu entry

## Decisions

- Match types are entries in `content/config/match-types.json`: Quick Match (three minutes, the default),
  Big Match (two halves, as in the picture) and First to Five (no clock). Rules read the chosen type and
  never its name.
- Teams that look alike never meet: `looksLike` in `teams.json` says which.
- **No Multiball.** The owner, 29 December: not worth adding today, it will confuse things. No other surprise, such as Double Hype, unless the owner asks. They asked for four
  on 30 December: [catch-and-surprises](../../active/catch-and-surprises/README.md). Still no Multiball.
- No coins, gems, levels or shop, though `intro.png` shows them: nothing to grind for or run out of.
  The owner wanted coins for a while, and dropped them again on 29 December.
- **Names over the other players: yes.** The owner, 29 December. Smaller than hers, with no arrow, and with the square or diamond that is under their feet. Only in
  a match, not in lessons or practice.
- **No mini-map for now.** The owner, 29 December.
- Set Up Match only picks from the lists and changes nothing in them.

## Done when

- [x] Score and clock stay right through pausing, overtime and a rematch (`tests/simulation/rules.test.ts`, `tests/e2e/match.spec.ts`)
- She can start a match without help (owner): in [qa-1](../../active/qa-1/README.md)
