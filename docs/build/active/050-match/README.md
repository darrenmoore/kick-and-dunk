# 050 Match

The rest of the match, laid out like `game-screen.png`. 029 made the title screen, the clock and the ending;
this adds choosing what to play, and the surprises.

**At the end:** a complete match she can start, play, finish and play again on her own.

Read first: `docs/game/engine/`, `docs/game/library/`, `docs/game/content/` (match types).

## Campaign and Arcade

The title screen offers two ways to play (065 has the whole idea). What this folder makes is **Arcade**: one or two people,
every move, and any match they like. 065 adds **Campaign**, for one person, and starts its matches in the same way, so keep "which
match" apart from the screen that chooses it. Until 065 is there, the title has Arcade only.

## Steps

- [x] Set Up Match, opened from the title screen that 029 made: who she is, against whom, arena, match type, difficulty. The choices come from
      `content/config/match-types.json`, the teams, players and arena files, so new ones appear by themselves. Players a side and length have no button of
      their own: the match types cover them. How it works: `docs/game/match/arcade.md`
- [ ] Who is playing: one, two together, or two against each other, with the joining from 100, if that is there by then
- [ ] Balance for three and five a side: a clumsy script still wins nearly every one (see `docs/game/ai/`). Measure with
      `scripts/matches.mjs --side=3` and `--side=5`. A bigger pitch may help: 032 has first numbers
- [x] Remember the last set-up on that computer
- [ ] Two people against each other: a winner's screen that cheers one and is kind to the other
- [ ] Match surprises, switched on or off per match type: Multiball and Double Hype first
      (`multi-ball.png`)
- [ ] A Hype bar for each team when two people play each other
- [ ] Combo pop-ups, Hype bar, mini-map. The control hints are done (029). Make each in `src/presentation/graphics/`, so that it
      can be looked at in `/tools/library/`. The Hype bar and the combo pop-ups are there already
- [ ] Names over the other players (029 left this): only hers has one now. Try it with five a side before deciding
- [ ] Picking up a gamepad halfway through. Pause is done (029)
- [x] A browser test that plays a match through to a rematch (029: `tests/e2e/match.spec.ts`)
- [ ] `docs/game/match/`: how to add a surprise. The set-up screen is written, and the flow from title to rematch, adding a match type, an
      ending and a menu entry are written (029)

## Decisions

- Match types are entries in `content/config/match-types.json`: Quick Match (three minutes, the default),
  Big Match (two halves, as in the picture) and First to Five (no clock). Rules read the chosen type and
  never its name.
- Teams that look alike never meet: `looksLike` in `teams.json` says which.
- No coins, gems, levels or shop, though `intro.png` shows them: nothing to grind for or run out of.
  The owner wanted coins for a while, and dropped them again on 29 December.
- Set Up Match only picks from the lists and changes nothing in them.

## Done when

- [ ] Score and clock stay right through pausing, overtime and a rematch
- [ ] She can start a match without help (owner)
