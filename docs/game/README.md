# How the game is built, for AI agents

Read the folder for the thing you are about to change, before changing it. Each one starts with a
`README.md` that says how the thing works, which files to open and what must stay true. The other files
in it are step-by-step guides and gotchas.

| You are about to… | Read |
|---|---|
| Make or change any menu, button, card or text on the screen | [style/](style/README.md) |
| Change how the match plays: running, the ball, buttons, aim, scoring, boost pads, tuning, key hints | [engine/](engine/README.md) |
| Change how players look or move, or add a player, hair, extras or animations | [character/](character/README.md) |
| Change a move, a combo or the Hype bar, or add a move | [moves/](moves/README.md) |
| Change or add a surprise: the star, the present, the golden hoops, the last-chance rocket. Or what happens when a match drags | [surprises/](surprises/README.md) |
| Change who plays: the profiles, somebody new, or what is kept for each person | [profiles/](profiles/README.md) |
| Change somebody's own player, or the page where they dress up | [my-player/](my-player/README.md) |
| Change the lessons, the coach or the Practice page | [training/](training/README.md) |
| Change what happens when she runs close past somebody, or how the crowd, music and lights follow the match | [excitement/](excitement/README.md) |
| Change how the camera follows a match, or add a view or a close-up | [camera/](camera/README.md) |
| Change the pitch, goals, hoops or where the camera stands, or add scenery, elements, floors or arenas | [arena/](arena/README.md) |
| Change how the computer plays, or how hard it is to beat | [ai/](ai/README.md) |
| Make another team with a style of its own, or change the quiet help after lost matches | [ai/teams.md](ai/teams.md) |
| Change what comes after what: countdown, full time, winning and losing, playing again. Add a match type or a menu entry | [match/](match/README.md) |
| Change the tour round the world: the map, a country, the captain's hello, the stamps and the passport | [campaign/](campaign/README.md) |
| See what happened in a match that somebody played, or play it again | [match/saved-games.md](match/saved-games.md) |
| Play a sound, or add or change sounds and music | [audio/](audio/README.md) |
| Add or change an effect (burst, confetti, trail) or a graphic (big words, Hype bar), or show one in a match | [library/](library/README.md) |
| Change the title screen, or show players posing close up | [showcase/](showcase/README.md) |
| Make a video or a trailer of the game | [marketing-video/](marketing-video/README.md) |
| Check a change, or write or run any test | [tests/](tests/README.md) |
| Build or change a page in `tools/` | [tools/](tools/README.md) |
| Add or change a setting, a team, controls, or a kind of saved file | [content/](content/README.md) |

These come with the stage that builds them. Until then, the stage's README in `docs/build/active/` is
what we know.

| Folder | Covers | Written in |
|---|---|---|
| `camera/`, the rest of it | Photos | a small wish in `docs/build/parked/` |

## Where things are written down

- `AGENTS.md`: rules for all the code. Not repeated here.
- `.agents/skills/`: how to do a kind of job, such as testing or a play session.
- `docs/game/`: how each part of the game works and how to add to it.
- `docs/build/`: what we are building next, and why it was decided.

## Keeping these true

- When something cost you time and the code could not have warned you, add it to that folder's
  `gotchas.md`: what you see, why it happens, what to do. One entry, a few lines.
- Say a thing once, in the folder it belongs to, and link to it from the others.
- Write what the code cannot show: reasons, order of steps, traps, how to check. Name the file to open
  instead of copying code or numbers out of it, because copies go stale.
- Say why with every "never". A rule without a reason gets broken or followed blindly.
- Delete what is no longer true. No history of what changed.
- Start a new file when it answers a different question, not when a file feels long.
- If the code and a page here disagree, believe the code and correct the page.
