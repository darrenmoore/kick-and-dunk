# Kick & Dunk

A 3D browser arcade game mixing football and basketball, built by a parent for their eight-year-old daughter.

You need Node 22.12 or newer. Run `npm install` once.

Start it with `npm run dev`, then open the game: http://localhost:5280

It plays on a keyboard, but a gamepad is much better. We use PS4 controllers, plugged in with USB.

## What is in it

- **Campaign:** take your team round the world. Each country plays differently and teaches you a new move.
- **Arcade:** a quick match for one or two people, against each other or on the same side.
- **Practice:** a coach shows you each move and lets you try it.
- **Teams:** make your own, with a name, a badge and colours, and dress your player.
- **Surprises:** in some matches a star lands on the pitch, the hoops turn to gold, or the team that is behind gets one last chance.

There is no hosted version. It is a family project, and the code is here for anybody who wants to run it, change it or see how it was made.

## Tools

These open in the browser too, while `npm run dev` is running.

| Tool | Address |
|---|---|
| Learn the moves | http://localhost:5280/tools/moves/?turn |
| Change how a move works | http://localhost:5280/tools/moves/ |
| Make a player | http://localhost:5280/tools/character/ |
| Make an arena | http://localhost:5280/tools/arena/ |
| Pick the sounds | http://localhost:5280/tools/audio/ |
| Make the voices of the stadium | http://localhost:5280/tools/voices/ |
| Look at everything: animations, effects, graphics | http://localhost:5280/tools/library/ |
| Watch a match again | http://localhost:5280/tools/games/ |

## Finding your way around

- [What is being built, and what comes next](docs/build/done/initial/PROGRESS.md)
- [How each part works](docs/game/README.md)
- [The rules of the project](AGENTS.md), for people and AI agents
- [Where the sounds, music and lettering came from](assets/CREDITS.md)

The shouts in the game ("GOAL!", "DUNK!") are our family's own voices, so they are not in this repo. Without them those
moments are silent. Record your own at http://localhost:5280/tools/audio/

## How it was made

AI wrote the code, with Claude Code. I decided what to build, played it, and said what to change. The basics took about a day, on
28 December 2026, and it has been tweaks since then.

1. **Ideas in ChatGPT.** I talked the game through with it, then had it draw what the finished game might look like, and write
   [a roadmap](docs/build/done/initial/kick-and-dunk-development.md). The [match picture](docs/build/done/initial/game-screen.png) became the target.
   It is a drawing, not a screenshot.
2. **Skills from another project.** I had Claude Code copy its working instructions from [Inselnova](https://inselnova.com), my strategy game, and cut
   them down for this one. They are in [.agents/skills/](.agents/skills/), and the rules are in [AGENTS.md](AGENTS.md).
3. **Small numbered pieces of work.** Each has a folder that says what we should have at the end. The finished ones are in
   [docs/build/done/](docs/build/done/).
4. **Tools before the game.** First a page to make players, then arenas, then sounds, then a library of every animation and effect. I could look at
   each part and say what was wrong before there was a match to play.
5. **Then let it run.** Once the plan was clear I left it working for hours at a time, one night included. For newer ideas, I ask for a page of
   concepts to look at before anything is built.
6. **Play it, and say what is wrong.** This changed the game the most.

| What we noticed | What it became |
|---|---|
| I passed against the wall and could not catch up with the ball | A move, Wall Run |
| One corner shot went in every time | Goalkeepers who cover it, and remember what beat them |
| Weaving past somebody felt good but looked like nothing | A poof, a whoosh and a crowd that gets excited |
| One against one ended 10 to 1 in a minute | It is gone |
| When the two of us played, passes were hard to get to | Help getting to a pass that is meant for you |
| My daughter pressed "Surprise me!" by mistake, because it was beside PLAY | A simpler Arcade menu that asks one thing at a time |

Every match is saved on the computer it was played on, so I can say "look at my last game" and the AI can see what happened in it.

My daughter has played the campaign to the end. She wants more countries.

## Licence

[MIT](LICENSE). Sounds, music and lettering from other people keep their own licences, listed in
[assets/CREDITS.md](assets/CREDITS.md).
