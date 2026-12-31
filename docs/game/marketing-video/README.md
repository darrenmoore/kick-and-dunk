# Making a video of the game

A trailer or a bit of gameplay, filmed from the real game with its own sounds, and cut to the beat of the music. Finished videos are in
`docs/marketing/videos/`, named by date and time: `2026-12-29-1130-kick-and-dunk-trailer.mp4`. Everything on the way there goes in `temp/video/`.

It is not a recording of the screen. The page is given a clock of ours that moves on by one sixtieth of a second for each picture, so
the film is perfectly smooth however slow the computer is, and nobody has to play.

```text
tools/video/
  film.mjs           THE FILM: which clip when, the words, the wipes, the music. Change this first
  shots.mjs          every clip that can be filmed: a moment of a match, or a page of the game
  make.mjs           what `npm run video` runs
  edit.mjs           puts the clips, words, sounds and music together
  scenes.ts          WHAT TO LOOK FOR: a small story in one shot, which matches to look in, and how well a match tells it
  scenes.find.ts     plays the start of many matches without a screen, and keeps the ones that tell a scene best
  moments.find.ts    the same for whole matches, for single goals and moves. best.mjs lists them
  showman.ts         the hands that play in both: somebody who does what the hints say, and runs to a star
  match.html, .ts    the real game, playing one of those matches again
  overlay.html, .ts  the words and wipes, on nothing, to lay over the film
  recorder.mjs       our clock, our sound machine, the pictures. Seldom needs a change
  beat.py            finds the beat of a tune
```

It films **a copy of the game**, in `temp/video/game/`, made by `copy` or `find`. So work on the real game can go on meanwhile, and the moments keep
fitting the game they were found in. It starts and stops its own server (5390).

## Write the script first

The first trailer went straight to filming, and the owner turned it down: nearly every shot of a match was the end of an attack, sixteen goals and
dunks with the same big words and the same close-up. Each clip was fine, and the film was dull.

So write what is seen, second by second, in `docs/marketing/scripts/`, and **get the owner's yes before filming**. Read it as somebody who has never seen
the game: what do they learn next, and have they seen it before? The owner also picks the music, because an AI cannot hear it.
`docs/marketing/scripts/2026-12-29-trailer-2.md` is one, and says what was wrong with the first film. The newest in that folder is the one to film.

## Make one

`npm run video` lists the commands. Python with numpy is only for `tune`, and `ffmpeg` has to be installed.

1. `npm run video -- copy` copies the game as it is now. **It throws away the last copy and what was found in it,** so everything has to be searched
   again. Leave it out to change something in the last film.
2. `npm run video -- search opening` plays matches for a minute and lists the best, second by second: who had the ball, who took it, what was saved. Read
   them as a story, and put the name of the best into `shots.mjs`. A new kind of scene is an entry in `scenes.ts`. If nothing is found, it asks for
   too much: about one match in a hundred has a loss, a win back, a save and a goal in ten seconds. For one single goal or move there are `find` and `best`.
3. `npm run video -- film duel country-` films the clips with those names. Without names, only what is missing: after a `copy`, empty
   `temp/video/clips/` first, or old clips get mixed in. About a minute a clip, a quarter of an hour for all, so in the background.
4. `npm run video -- sheet duel` makes one picture of many small ones. Look at it before cutting the clip.
5. Cut in `film.mjs`, then `film overlay` for the words (3 to 4 minutes), then `look` for a quick one in `temp/video/quick.mp4`. It says if a clip is silent.
6. `npm run video -- cut` writes the real one. Look at a `sheet` of that as well, and check its sound: `ffmpeg -i <file> -af ebur128 -f null -`
   should say about -14 LUFS.

Changed only a word? `film overlay`, and `cut`. Changed how long a cut is? The same, because the words are counted from the cuts.

## Do

- **Count in bars of the music** (`BAR`), whole and half ones. A cut on the beat feels right, and the same cut a little off feels broken.
- **One tune, from its own beginning,** and never turned down by itself at a goal. In `film.mjs` it is soft and muffled until bar `opens`, as if from
  another room, and then all of it comes with the logo. Each cut has its own `volume` for the game's sounds: loud for a match, low for a menu. For another tune, `npm run video -- tune <file>` gives its beats a minute and its quiet and loud bars.
- **Show play, not endings.** Start long before the ball goes in, with somebody losing it, winning it back or being saved, so that people wonder. One shot of
  nine seconds without a cut is worth more than five goals.
- **Few scores,** four or so in a whole film, each one different.
- **Make each part lead to the next:** a game, then what else there is to do with it.
- **Show different things next to each other:** another arena, another move, near after far, day after night.
- **Few words,** three to five at a time, and one idea each. The game already shouts the name of each move, so do not say it twice.
- **Keep the words out of the game's way:** its own are in the middle and at the top, ours are at the bottom. The Hype bar is at the bottom right, so
  words over a match are on the left. With two players there is one on each side: hide them (`css`).
- **Come close:** `view: 'close'` for a match that has to be exciting, and `glide` with `clean` to show a whole arena from far away.
- **Let one shot fit the next:** whoever joins on the Arcade screen is who plays in the match after it (`keep`).
- **Hide what is only for playing** (key hints, the corner buttons), and show it only where it says something (`hints: true`).
- **Say only what is true.** No made-up reviews, prizes, numbers or shops.

## Don't

- **Don't make a list:** four people saying hello, five parties in a row. Show one, or show them doing something.
- **Never the family's own voices.** `voice-*` are theirs and are not to be shared (`assets/CREDITS.md`), and a video gets sent to people. The recorder
  does not let the page have them, so those sounds are silent. Leave that in, whoever asks for "all sounds", unless the owner says so for that video.
- **Nor names, faces, or games that the family played,** without asking. The matches here are played by a script. `temp/games/` is theirs.
- **Only music and sounds from `assets/CREDITS.md`,** where the licence of each is. A tune from anywhere else gets a video taken down.
- **Don't record the screen,** and don't film with the computer's own clock: a slow picture is then a jerk in the film, and the owner cannot use the
  computer meanwhile.
- **Don't change the game for a film,** such as fuller Hype or a slower keeper. Search longer, or for something else.
- **Don't film on 5280,** and one browser at a time.
- **Don't publish it.** Making it is the job. Where it goes is up to the owner.

## Gotchas

**A page goes somewhere by itself while it is filmed, or "waited too long".** Either a file in `temp/video/game/` was saved while filming, or `film` was
started twice. Or somebody's controller was pressing buttons: a browser that nobody sees feels it as well, so the recorder says there is none.

**The owner is playing.** Filming takes most of the graphics card and makes their game slow. The newest file in `temp/games/` changes every ten seconds during a match: so
`find` and `film` refuse until it has been quiet for four minutes.

**Another match than the one that was found.** A moment is a seed and the presses of one player. Any change to the simulation, the settings of a match or a move
makes the same presses play out differently, so a new copy of the game needs new moments. `film` says "this is not the match that was found" when the score is not what it was then.

**Nothing is found, however long it looks.** Mostly the hands never get there, and longer does not help: 680 matches had no plain dunk after a pass. Print what she
did score with and what came before, for 30 seconds, and choose from that. Or teach `showman.ts` what to go for, as `forGold` does for the golden hoops.

**The best moment is not in the film.** A wipe covers the last third of a second of a cut, so whatever a clip is about has to be over a second before its end.

**The first pictures of a page are a purple loading screen.** `menu()` in `shots.mjs` waits for something on the page (`ready`) and until the wipe has gone.

**A match in a film starts by itself.** Nobody can press there, so `match.ts` says `waits: false`. The real game waits for a press, and a film of its own page has to press
too.

**Two players** are two lists of presses, and `match.ts` says that nobody's controller is missing. A menu that asks for a controller gets a made-up one from
`window.pads`.

**No sound at the start of a clip.** The game makes its sound machine at the first sound, so before that there is silence. That is right.

**Something moves at the wrong speed or stands still.** It uses a clock that `takeOver()` in `recorder.mjs` does not know. It has `performance.now`, `Date`,
`requestAnimationFrame`, the timers, the browser's own animations and Web Audio. A `<video>` or `<audio>` element would need adding.

**Getting to the middle of a match** goes in steps of a tenth of a second. That is the longest step the game takes, and the match plays the same.

**Colours look washed out or too strong** in one player and not another: the film has to say that it is BT.709 (`-colorspace` and the rest in both scripts).

**Hear it, or measure it.** The first cut had a clip with no sound and a logo that was quieter than the match before it, and neither shows in a picture.
`edit.mjs` therefore sets one volume for the whole film; `loudnorm` by itself turns the quiet parts up and the loud ones down.

**The title's logo lands when the page opens,** and that is over before the wipe has gone. Its clip starts later (`from`), and the slam is one of the `extras`.

**"… is missing" or "… is 3.00 s long, and the film wants it up to …"** from `cut`: film that clip, or make it longer in `shots.mjs`.
