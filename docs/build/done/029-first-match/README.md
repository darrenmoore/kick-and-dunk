# 029 First match

The first whole game: a title screen that makes her want to press Play, a match against the computer, and a
winner. The owner asked for this before two players and the tricks, so it takes the parts it needs from 040
and 050.

**At the end:** she presses Play, plays a match against the computer, wins or loses, and presses Rematch.

Read first: `docs/game/engine/`, `docs/game/library/`, `docs/game/audio/`, `docs/game/character/`.

## Steps

**In the simulation**

- [x] A tackle: Z near whoever has the ball takes it. The other stumbles for a moment, cannot take it straight
      back, and cannot be tackled over and over
- [x] Keepers: stay between the ball and the goal, dive, catch, and throw or pass it out
- [x] A match: kick-off, clock, halves, target score, golden goal, the end. Practice still has none of these
- [x] The computer plays through the same commands a person does. Easy, medium and hard change how fast it
      notices, how well it aims and how often it does something silly, never how fast it runs
- [x] Hundreds of fast matches in Node that report scores, possession and stuck play

**On the screen**

- [x] The title screen, as alive as `../../active/initial/intro.png`: the real players posing on the real street court,
      the logo, a big Play, How to Play, Settings
- [x] Play goes straight into a match against the computer. Practice is there too
- [ ] The scoreboard with clock and badges, names over the players, the big words. Only hers has a name; the others have a
      square in their team's colour
- [x] Countdown, kick-off after each score, last seconds, full time
- [x] You Win and Try Again as in `../../active/initial/win-loose.png`: fireworks and jumping, or rain and sulking, with
      Rematch the biggest button
- [x] Faces that change: happy, determined, shocked, fed up
- [x] Every sound that waits for these: countdown, whistle, tackle, stumble, near miss, win, lose, menu music
- [x] `docs/game/ai/` and `docs/game/match/`

## Decisions

- Two a side: she and a keeper against a player and a keeper. Shots go in nearly every time by design, so with
  nobody in goal it would only be a race. More players come with 040.
- Her keeper is played by the computer. She is always the same player, so there is nothing to switch.
- Quick Match is easy, and easy means she usually wins. Losing now and then is part of it.
- No coins, gems or levels, though `intro.png` shows them.

## Done when

- [x] 100 fast matches on each difficulty finish with no errors, no stuck ball and goals at both ends
- [x] A clumsy script, standing in for her, beats easy more often than not and hard hardly ever (86 and 12 of 100)
- [x] The score and clock stay right through pausing, golden goal and a rematch
- [ ] It holds 60 frames a second, or close to it, on Low on this computer. Needs a quiet computer to measure
- [ ] She can start a match without help, and asks for another (owner)
