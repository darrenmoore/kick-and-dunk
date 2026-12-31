# Sound and music

The game says what happened; the sound answers. `audio.play('kick')` finds `content/audio/kick.json`, which
says which recording to use, how loud, and what comes along with it. The owner and their daughter choose all
of that at `/tools/audio/`.

- [adding.md](adding.md): add a sound, a track or a recording of your own, or change a home-made one.
- [stadium.md](stadium.md): the voice of the stadium, made from typed words at `/tools/voices/`.
- [gotchas.md](gotchas.md): what you see (or do not hear), why, and what to do.

## What it should sound like

A street party inside an arcade machine: funky, bright, a bit silly. **Exciting comes from contrast.** Kicks
and bounces are short and fairly quiet, because she hears hundreds. Goals, dunks and supers are huge because
the rest is not. If everything gets louder, nothing is exciting, so turn other things down first.

- Real recordings for real things (ball, net, crowd, whistle), home-made ones for magic (combos, Hype,
  supers). Crowds made by a computer sound fake; recorded magic sounds ordinary.
- Going wrong is funny: a slide whistle, a sad trombone. Never a buzzer.
- The music has no words, because they fight with the crowd and the callouts.

## Using it in the game

`gameAudio()` in `src/game/sound.ts` gives the one player everything shares. `src/game/match_sounds.ts` turns
what the simulation announces into sounds, so a new event gets its line there.

| When | Call |
|---|---|
| Something happens | `play(id)`; for kicks and passes `play('kick', { strength })`, from 0 to 1 |
| It happens somewhere on the pitch | `pan`, from -1 on the left to 1. `match_sounds.ts` adds it by itself. Only for effects |
| One more trick in a combo | `play('combo', { step })`, counting from 0. It climbs by itself. Only for her team |
| Somebody does a move | What `cues` says in `content/moves/<id>.json`, by itself. The plain sound of a kick or throw is left out then. `sounds.moveOfOthers` in `hud.json` makes it softer for everybody but her; a super is loud from anybody |
| It is the other team's | `alone: true`: without what the sound brings along, or the family would shout for their dunk |
| A match starts | `play('match-music')`. It goes round until `stop(id)`. With more than one track ticked under Music in the tool, each match gets another |
| The crowd during a match | `crowd-murmur`, `crowd-claps`, `crowd-rumble` and `crowd-come-on` all go round, and `setLoudness(id, share)` makes each louder and softer. `src/game/excitement/thrills.ts` does it, by [how exciting it is](../excitement/README.md) |
| Something nearly happened | `play('close-call', { step })`, higher for each dodge in a row, and `crowd-wow`, louder each time. `close-call-great` and `crowd-wow-big` for the best |
| The crowd held its breath for nothing | `play('crowd-ohh')`: it breathes out |
| Hype changes | `setHype(0 to 1)`: the music goes from muffled to wide open. In a match it follows the excitement |
| The game is paused | `setPaused(true)`: silence, and everything goes on from the same place afterwards |
| 3, 2, 1 before a half | `play('countdown')` for each number, then `play('countdown-go')` with the whistle |
| Nobody has started the match yet | `play('match-reminder')`, softly, now and then. `src/game/match_start.ts` does it |
| The ending is on the screen | One of `FANFARES` in `src/game/ending/plan.ts`, or `play('lose')`; the menu's music comes after it |
| The last seconds, and golden goal | `setHurry(true)`: the music speeds up. `false` afterwards. When is `hurryFromSeconds` |
| A near miss | `play('crowd-oooh')`. Only the rules know it was near, so the rim sound does not bring it |
| A super | `play('charge')`, and the hit about 0.15 s after the charge ends. In a match both are in the `cues` of the move. That tiny silence is what makes the boom big |

`goal` brings the crowd's roar and the family's own shout, and `hoop` a cheer, through `also` in their files,
so do not ask for those too. They are for her own team: a score by the others is only the net and a friendly `crowd-aww`.
`tools/audio/moments.ts` has whole moments written out in order, with timings that work.

## How it works

| File | What it does |
|---|---|
| `src/content/sound.ts` | What a sound file may say, and the check on it |
| `src/presentation/audio/audio.ts` | Plays everything. The drawing in it shows what is connected to what |
| `src/presentation/audio/variation.ts` | Which recording next, and how high. The only choices with a test |
| `src/presentation/audio/presses.ts` | Every press of any kind, because a browser is silent until the first |
| `src/presentation/audio/volumes.ts` | The volume sliders and mute, remembered on each computer |
| `content/config/audio.json` | The list of every track, starting volumes, how far the music dips, the Hype muffle, the tool's headings |
| `tools/audio/` | The page. `music.ts` is its Music tab: every track, and where it plays |
| `server/recordings.ts` | Saves what is recorded in the page |
| `scripts/sound/` | Makes and prepares recordings. Not part of the game, but `level.mjs` also levels voices in the page |

## What must stay true

- Sound only listens. It gets events from the simulation and never gives an answer back, so muting it cannot
  change a match. Its random numbers are its own.
- A missing or broken sound is one warning and silence, never an error in the middle of a match.
- Once per event, never per frame. `gap` and `most` in each file catch the rest, such as a ball rattling in a
  corner.
- Nothing starts at full volume out of silence. Recordings are levelled, long ones fade in, and a limiter
  holds the total.
- Voices stay on this computer. The page sends them only to our own local server, and `voice-*` files are a
  child's voice: leave them out of anything that is shared.
- Every recording is in `assets/CREDITS.md` with its licence. A test fails if one is not. Use CC0 only, so
  there is never a question about it. The one exception is `say-*`, whose voice is Apache 2.0.
- Volumes belong to the computer, not to `content/`: she and the owner may want different ones.
