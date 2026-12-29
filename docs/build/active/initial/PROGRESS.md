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

**What comes next** (the owner, 29 December): 100, 031, 032, 033, 034, 036, 085, then the rest by number. 100 goes first because the owner wants to
play with their daughter. Without a line like this one, the lowest number is next. 030 and 035 are built and wait for the owner.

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
| 040-teams-and-ai | Five against five |
| 050-match | A whole match, title to rematch |
| 055-camera | A camera that follows the play, a choice of views, and close-ups of the big moments |
| 057-excitement | Close calls that poof and whoosh, and a crowd and music that rise with the play |
| 058-every-win-different | Another party, dance and words each time she wins |
| 060-effects-and-sound | Glow, noise and celebrations |
| 065-campaign | One person's team goes round the world, learning a new move in each country |
| 070-polish | Whatever she shows us needs fixing |
| 085-who-is-playing | Up to five people, each with a face and a name that the game remembers |
| 100-two-players | Two people, each with their own keys or gamepad, playing each other or together. **Next** |

Where a folder has a `PROGRESS.md` of its own, it says how far that work got and what is left: 025 and 060 do.

The gaps between numbers leave room to add something, such as `015-...`, without renaming.

Players and the arena come before the engine because they can be made and checked by looking, and the
engine then has something real to move. Moves come after it, because they need a ball that behaves.

Each folder also leaves a guide for the next agent in `docs/game/`.

Ideas for after all this are in [parked/](../../parked/README.md): more arenas, more countries. Coins, locks and swapping moves were dropped
on 29 December. The owner decides when a parked folder starts.

## Waiting for the owner

Folders move to `done/` without these. Tick them here.

- [ ] She has made a player herself, at `/tools/character/` (001)
- [ ] Kicking the ball about alone is fun for five minutes (020)
- [x] A real PS4 controller works, plugged in by USB (020). The owner played a match with it on 2026-12-28
- [ ] She can start a match without help, and asks for another (029)
- [ ] The effects and big words look right, at `/tools/library/` (025)
- [ ] The sounds and music picked together, at `/tools/audio/` (060)
- [ ] The goal celebration gets a reaction (027, 060)
- [ ] An agent was told about a moment by the number of its game, and found it (028)
- [ ] She has a favourite view, and nobody feels sick (055)
- [ ] With sound on, the excitement is not too much, too little or too loud, and somebody watching says "ooh!" (057)
- [ ] She says "I got the bus!" (058)

## Play sessions

The owner on their own, 2026-12-28, one match with a PS4 controller. Said the keeper should pass to their player (done). Passed the
ball against the wall to run onto it, and could not catch up: that became Wall Run in 030. Wanted silence in a pause, and a
button for the music on the title (both done).

The owner, 2026-12-29, the whole campaign in one go (games 5 to 10): lost to Japan 2 to 5 and won the second try 5 to 2,
and won the other four, the USA and the final by one point. One against one was no fun, 10 to 1 in a minute: it is
gone, and Brazil has Goal Party, three a side.

The owner, 2026-12-29: nobody knows how to do the moves, and the Arcade screen does not say what its buttons are. That became 031, 032 and 033.
They also want to choose their own team, and not always be Blue: 034.

None with her yet. The first is worth doing now, with 020, and again at 100 with two of them.
