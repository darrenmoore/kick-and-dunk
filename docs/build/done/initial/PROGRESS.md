# Progress

## Pictures

| Picture | Use it for |
|---|---|
| [game-screen.png](game-screen.png) | The match: camera, pitch, scoreboard, Hype bar. The main target |
| [intro.png](intro.png) | Title screen, and players close up. No coins, gems or levels |
| [play.png](play.png) | A second arena: night-time street court, with a closer camera. Name over your player |
| [sprites.png](sprites.png) | Poses for the animations, balls, goal, hoop, barrier, boost pad, effects, button icons |
| [mega-dunk.png](mega-dunk.png) | The super dunk (030, 060) |
| [rocket-kick.png](rocket-kick.png) | The super shot, and shocked faces around it (030, 060) |
| [multi-ball.png](multi-ball.png) | Several balls at once, and double Hype (020, 050) |
| [win-loose.png](win-loose.png) | Winning and losing screens (050) |
| [config-tools.png](config-tools.png) | Mood only: our tools are much simpler |

## Folders

Work goes through the numbered folders in `docs/build/active/`. A finished folder moves to `docs/build/done/`.

**What comes next:** `design`, then `catch-and-surprises`, then `optimisations` when nothing else is half built. The owner asked for all of them on
30 December. What is built and has to be tried is in qa-1.
`made-voices` came the same day: its samples come first, and the owner says when the rest is built. Without a line like this one, the lowest number is next.

When only checks are left, a folder moves to `done/` and its checks go in `qa-1`.

| Folder | What we have at the end |
|---|---|
| 001-character-tool | Players you can make, dress and save |
| 010-arena-tool | The pitch from the picture, players standing on it |
| 020-game-engine | **First playable:** one player, one ball, goals and hoops |
| 025-library | A page to look at every animation, effect and graphic |
| 027-one-game | Engine, sound, effects and graphics working as one, with the full goal celebration |
| 028-saved-games | Every match is kept, so that anybody can look at what happened in it |
| 029-first-match | **First real game:** title screen, a match against the computer, a winner, a rematch. |
| 030-moves-tool | Tricks, combos and Hype |
| 031-practice-pitch | A coach who shows her each move and lets her try it |
| 032-pitch-size | Small, Normal or Big, chosen in Arcade |
| 033-arcade-screen | Setting up a match on the whole screen, with words on everything |
| 034-our-team | She chooses which team is hers, in Arcade and in the Campaign |
| 035-difficulty-and-assist | Teams that play differently, no shot that always works, and quiet help when she is losing |
| 036-my-player | She dresses her own player, and everything to wear is hers from the start |
| 037-help-to-the-ball | A pass that is meant for you is one you get to |
| 038-end-screen | After a match: the score at the top, and two buttons. With it came `docs/game/style/`, how every screen should look |
| 040-teams-and-ai | Five against five |
| 045-switch-player | Taking over a teammate with L1, for who wants it |
| 050-match | A whole match, title to rematch |
| 055-camera | A camera that follows the play, a choice of views, and close-ups of the big moments |
| 057-excitement | Close calls that poof and whoosh, and a crowd and music that rise with the play |
| 058-every-win-different | Another party, dance and words each time she wins |
| 060-effects-and-sound | Glow, noise and celebrations |
| 065-campaign | One person's team goes round the world, learning a new move in each country |
| teams | Everybody has a team of their own, with a name, a symbol and colours |
| match-start | A match waits for a press, and then counts down |
| music | Thirteen tracks, another one each match, and a Music tab at `/tools/audio/#music` to choose them |
| design | Every screen by the same few rules |
| 085-who-is-playing | Up to five people, each with a face and a name that the game remembers |
| 086-simple-arcade | Arcade asks one thing at a time: how many, who, and PLAY |
| 100-two-players | Two people, each with their own keys or gamepad, playing each other or together. Seats and controls for each are remembered |
| [catch-and-surprises](../../active/catch-and-surprises/README.md) | Thrown balls are caught, four moves from two presses, and surprises in a match. No number yet: the owner says when it starts |
| [made-voices](../../active/made-voices/README.md) | Type some words, pick a style, and hear them shouted in the game |
| optimisations | Smooth on her computer. It was 070-polish |
| qa-1 | Everything that is built and still has to be tried, by an agent, the owner or her |

Where a folder has a `PROGRESS.md` of its own, it says how far that work got and what is left: 025 and 060 do.

The gaps between numbers leave room to add something, such as `015-...`, without renaming.

Players and the arena come before the engine because they can be made and checked by looking, and the
engine then has something real to move. Moves come after it, because they need a ball that behaves.

Each folder also leaves a guide for the next agent in `docs/game/`.

Ideas for after all this are in [parked/](../../parked/README.md): a jump ball and star tiles, more arenas, more countries, more outfits. Coins, locks and swapping moves were dropped
on 29 December. The owner decides when a parked folder starts.

## Waiting for the owner

Everything that is built and still has to be tried is in [qa-1](../../active/qa-1/README.md). Tick it there.

## Play sessions

The owner on their own, 2026-12-28, one match with a PS4 controller. Said the keeper should pass to their player (done). Passed the
ball against the wall to run onto it, and could not catch up: that became Wall Run in 030. Wanted silence in a pause, and a
button for the music on the title (both done).

The owner, 2026-12-29, the whole campaign in one go (games 5 to 10): lost to Japan 2 to 5 and won the second try 5 to 2,
and won the other four, the USA and the final by one point. One against one was no fun, 10 to 1 in a minute: it is
gone, and Brazil has Goal Party, three a side.

The owner, 2026-12-29: nobody knows how to do the moves, and the Arcade screen does not say what its buttons are. That became 031, 032 and 033.
They also want to choose their own team, and not always be Blue: 034.

**The first one with her, 2026-12-29,** games 28 to 30, against each other with a controller each. (Game 27, just before, was one person alone.)

| Game | What | Score |
|---|---|---|
| 28 | Two a side, Sunset City | Player 1 (Sky) 1, player 2 (Mali) 16 |
| 29 | Five a side, two halves, Lantern River | Player 1 (Sky's team) 7, player 2 (Ruby's team) 14 |
| 30 | Two a side, Street Court | Player 1 (Sky) 0, player 2 (Haru) 17 |

What the owner said:

- When the goalie or a player passes, the ball is sometimes hard to get to. They want some lock on or help: 037.
- They would like to switch to a player the computer is playing, as in other football games, if they choose to: 045.
- Arcade is too heavy. First one player or two, then who, and controllers for two: 086, with the people of 085.
  Their daughter pressed "Surprise me!" by mistake, because it is beside PLAY.
- Later that day, looking at the screens: buttons are often too close together, Practice shows too much at once and does not need "With others", and in Settings
  Done looked like everything else. All three are done, and are rules in `docs/game/style/` now.
- After a match there is too much at the bottom, and the score is too close to Rematch. Two buttons, Back to Arcade and under it Rematch: 038.

What the games show, and nobody said:

- Half of the keeper's throws in game 28 went to the other side, and the ball was loose for about 40% of play (037).
- Player 1 pressed nothing for the last 80 seconds of game 30: that was the owner, watching her play. Kick-offs after that say nothing about tackles.
- Player 2 won all three by a lot. The owner says they were player 1 in the first, and that she was player 2 when they watched.
