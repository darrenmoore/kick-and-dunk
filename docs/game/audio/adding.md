# Adding sounds

## Our own voices

At `/tools/audio/`, pick a sound and press Record. The shout is trimmed, made as loud as everything else and
played back; Keep it saves `assets/audio/voice-<id>-<number>.wav` and the sound's file. Any sound that does
not loop can be recorded, so a "boing" done by mouth works too: it becomes the take "Our own".

The sounds under Shouts start with nothing recorded, and are silent until then. `goal`, `dunk`, `mega-dunk`,
`rocket-kick` and `win` bring them along through `also`. For another shout, copy `shout-goal.json` and add its
id to the `also` of the moment it goes with.

Taking a recording out of a sound leaves its file in `assets/audio/`, so it can be put back by hand. Delete
the file if it should really be gone.

The scripts below need `ffmpeg` on the PATH. Recording in the page, and the game, do not.

## Prepare a recording

```bash
node scripts/sound/add.mjs "C:/somewhere/door slam.m4a" door-slam-1 --from=0.4 --to=1.9
```

It trims, sets the loudness and saves `assets/audio/door-slam-1.ogg`. The options are at the top of the
script: fades, stereo, a second sound on top, and loops. Then add a line to `assets/CREDITS.md`.

Number several recordings of the same thing (`-1`, `-2`, `-3`). The game never plays the same one twice
running, and three is enough to stop a kick sounding like a machine.

## Another choice for a sound we have

Add a take to its file in `content/audio/`. The tool shows it as a button:

```json
"takes": [{ "name": "Party horn", "files": ["goal-party-horn"] }, { "name": "Stadium horn", "files": ["goal-horn"] }]
```

Everything in one take is the same thing recorded again. Different ideas are different takes.

To hear two things at once, make the second a sound of its own and add its id to `also` in the first.

## A new sound

1. Copy the nearest file in `content/audio/` to `<id>.json`, and change `id`, `name`, `when` and `takes`. The
   id is what the game will ask for, so name the moment (`multiball`), not the noise (`pop`).
2. Refresh `/tools/audio/`. It is there, under its `group`. A new group goes in `content/config/audio.json`.
3. Play it where it happens. In a match that is a line in `src/game/match_sounds.ts`:
   [../match/adding.md](../match/adding.md#a-sound-for-something-that-happens).
4. `npx vitest run sound` checks the file, the recordings and the credits.

What each field does is in `src/content/sound.ts`. `duck` is for the big moments only: when the music dips
all the time, it sounds broken.

## Music

Pick something of about 115 to 130 beats a minute, with no words. Find a stretch of whole bars and cut it so
the end runs into the start:

```bash
node scripts/sound/add.mjs track.mp3 music-new --from=9.39 --to=61.91 --loop=0.02 --stereo
```

- One bar lasts 240 / (beats a minute) seconds. The loop has to be a whole number of them, to the millisecond.
- `--from` is the start of the bar less the blend (`--loop`), because the blend uses the bit just before it.
- A track that its author already made into a loop needs no cutting: use `--fade-in=0 --fade-out=0` and no `--loop`. Check that it
  lasts a whole number of bars and has no silence at the end. Some do.
- Listen to the join three times round. A crowd or rain has no beat: use a blend of a few seconds.

Name it `music-<something>` and add it to `tracks` in `content/config/audio.json`, and to `assets/CREDITS.md`. It is then under Music
at `/tools/audio/#music`, where the owner ticks the places that play it. "Hear the join" there plays the last seconds and goes round.

Those ticks are the files of the one take in `match-music.json` and `menu-music.json`. With more than one, each start plays another track,
never the same one twice running. A new place is one more file like those two, and gets its own column.

## Change a home-made sound

Every one is a short recipe in `scripts/sound/make.mjs`, built from notes, hiss and struck metal
(`synth.mjs`). Change it, then make just that one and refresh:

```bash
node scripts/sound/make.mjs rocket
```

`kick-real-*` has `kick-arcade-*` mixed underneath, so it does not follow a change to that recipe.
