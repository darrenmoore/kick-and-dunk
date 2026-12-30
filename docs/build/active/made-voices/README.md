# Made voices

Somebody types some words, presses a style such as Announcer or Giant, and hears them shouted in the game. No microphone needed.

Asked for by the owner on 30 December: more voices without recording them, words of their own typed in, changed until they sound awesome, "perhaps even
layering them on top of each other".

Read first: [docs/game/audio/](../../../game/audio/README.md), and the `game-feel` and `style` skills.

## What was wrong

- Every shout has to be recorded by somebody at the microphone in `/tools/audio/`.
- Those recordings are private (`voice-*` is ignored by git), so a copy of the game from GitHub has silent shouts.

## Where we are

Built on 30 December, and explained in [docs/game/audio/stadium.md](../../../game/audio/stadium.md). What is left is listening.

- [x] Samples, and then a page to try them. The owner: "not right yet", the goal and the crowd not clear, and wants to see and change pitch and speed
- [x] A tool of its own, `/tools/voices/`: words, 14 styles, sliders, layers, Save
- [x] The owner chose Stadium, "but not always the same amount of reverb": four versions of each, from the least echo to the most
- [x] An intro: "Welcome to Kick and Dunk!", at the first press on the title
- [x] Ten moments: the title, kick-off, goal, slam dunk, Mega Dunk, Rocket Kick, super ready, half time, golden goal, a win
- [ ] (owner) Listen with their daughter. Which words and how much echo? Is Kokoro lively enough, or do we bring in files from another one?
- [ ] (owner) In a match: is it too much together with their own shouts, the horn and the crowd? `wait` and `volume` are in `content/audio/say-*.json`

## Decisions

- **A tool of its own**, not a tab in the sound tool: the owner's choice.
- **It answers the family's own shouts** about a second later. None of those was replaced.
- **Made in the tool, played as a file.** The game needs no model and no internet.
- **Only for our team, and not in practice**, where the coach does the talking.
- **Ordinary hoops say nothing.** There are too many.

## Left out

- Players' names, and a commentator with long sentences
- Keeping a mix as a new style from the page: it is one entry in `content/config/voices.json`

## Done when

- [ ] The owner types new words, makes them sound good and hears them in a match, without help
- [x] A line made last week can be opened, changed and kept again: `tests/e2e/voices-tool.spec.ts`
- [x] The game plays them without the voice maker: they are files like every other sound
