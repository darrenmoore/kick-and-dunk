# Kick & Dunk

A 3D browser arcade game mixing football and basketball, built by a parent for their eight-year-old daughter.

You need Node 22.12 or newer. Run `npm install` once.

Start it with `npm run dev`, then open the game: http://localhost:5280

## Tools

These open in the browser too, while `npm run dev` is running.

| Tool | Address |
|---|---|
| Learn the moves | http://localhost:5280/tools/moves/?turn |
| Change how a move works | http://localhost:5280/tools/moves/ |
| Make a player | http://localhost:5280/tools/character/ |
| Make an arena | http://localhost:5280/tools/arena/ |
| Pick the sounds | http://localhost:5280/tools/audio/ |
| Look at everything: animations, effects, graphics | http://localhost:5280/tools/library/ |
| Watch a match again | http://localhost:5280/tools/games/ |

## Finding your way around

- [What is being built, and what comes next](docs/build/active/initial/PROGRESS.md)
- [How each part works](docs/game/README.md)
- [The rules of the project](AGENTS.md), for people and AI agents
- [Where the sounds, music and lettering came from](assets/CREDITS.md)

The shouts in the game ("GOAL!", "DUNK!") are our family's own voices, so they are not in this repo. Without them those
moments are silent. Record your own at http://localhost:5280/tools/audio/

## Licence

[MIT](LICENSE). Sounds, music and lettering from other people keep their own licences, listed in
[assets/CREDITS.md](assets/CREDITS.md).
