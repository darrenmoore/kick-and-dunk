# The voice of the stadium

Nobody recorded it. Words are typed at `/tools/voices/`, a computer voice says them, and they are layered and echoed until they sound like
a stadium. The game plays the finished files, `assets/audio/say-*.ogg`, and knows nothing about how they were made.

| File | What it does |
|---|---|
| `content/voices/<id>.json` | The recipe for one moment: words, sliders, layers. `src/content/voice.ts` checks it |
| `content/audio/say-<id>.json` | The sound: how loud, and `wait`, the seconds it leaves for the family's own shout to be heard first |
| `content/config/voices.json` | Styles, slider limits, which voices there are, the order in the tool |
| `src/game/stadium.ts` | What is said when, one thing at a time. Which move has which line is `stadium` in `audio.json` |
| `scripts/voice/engine.mjs` | Says it with Kokoro, then ffmpeg and our own code. `server/voices.ts` lets the page use it |

Each moment has four versions, from the least echo to the most, and the game never plays the same one twice running. With more than one line of words,
they take turns over the versions.

## Do

- **Another style:** one entry under `styles` in `voices.json`.
- **Another moment:** copy a file in `content/voices/` and its `say-` file in `content/audio/`, add the id to `order`, run
  `node scripts/voice/make.mjs <id>`, and say it in `src/game/stadium.ts`. For a move, a line under `stadium.moves` in `audio.json` is enough.
- **Check the words:** `node scripts/voice/hear.mjs <id>` writes down what a speech recogniser hears. It is rough, but finds a voice that has lost its
  words. Then let the owner and their daughter listen.

## Gotchas

- **The words are not clear.** Every layer is stretched to the length of the first, which is the loudest and finishes the word alone. Turn the others,
  the boom and the grit down. Sliding the pitch up costs "goal" its L.
- **A stretched word is said wrong.** "Goooal" becomes "goo-ohl". Type the plain word and turn the speed down.
- **Whole phrases are clearer than one word:** "It's a goal!" and not "Goal!". "Kick! And dunk!" by itself sounds like "chicken dunk".
- **New words take seconds.** Each voice says them once and keeps them in `temp/voice-cache/`. After that only the effects are made again.
- **The first voice on a new computer takes long.** The model, 90 MB, is downloaded to `temp/voice-model/`. It needs `ffmpeg` too. The game needs neither.
- **ffmpeg's `vibrato` gives garbage about one time in twelve.** The wobble is our own code.
- **Never copy the voice of anybody in the family.** `voice-*` is theirs and stays on this computer. `say-*` may be shared.
