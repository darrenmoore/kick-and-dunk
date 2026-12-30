# Music

More music, another track each match, and one page to choose it all.

**At the end:** thirteen tracks. A match plays another one each time, and the owner and their daughter tick which ones play where.

**Finished on 30 December.** The owner listened to every track and is happy with them all. How it works is in
[docs/game/audio/](../../../game/audio/README.md), and adding a track in [adding.md](../../../game/audio/adding.md#music).

Read first: `docs/game/audio/` and `docs/game/tools/`.

## What was wrong

The owner, 30 December: "we need more music". Then, about the page: improve it, give music a tab, and "I want to see all music choices, not just where
they'll be".

**Why, in the code:** there were five tracks, and she heard two. A loop always played the first file of the take that was picked, so every match had Funky House. In
`/tools/audio/` a track was only a choice inside the place it had been added to.

## The new tracks

All from OpenGameArt and CC0. Who made them is in `assets/CREDITS.md`.

| Track | What it is | Plays in | How it goes round |
|---|---|---|---|
| Raspberry Jam | New Jack Swing funk, 112 beats a minute | Matches | Our cut, 24 bars |
| Rhythm Garden | Funky electronic, 116 | Matches | Our cut, 40 bars |
| Disco Boogie | Funky disco, 110 | Matches | Its author's loop |
| Jetstream Joyride | Simple and groovy, 120 | Matches | Our cut, 24 bars. Its own loop ended in 2.6 seconds of silence |
| Fever Stadium | Eurobeat, 165: the fastest | Matches | Its author's loop |
| Empacotatron | Busy and bleepy, 168 | Matches | Its author's loop |
| Funky Menu | A short funky loop, 104 | Nowhere yet | Its author's loop |
| Wacky Workings | Silly, with a funky bass, 103 | Nowhere yet | Its author's loop |

## Steps

- [x] Eight tracks, as loud as the others and cut to whole bars. *A script measured the length, the loudness, the jump at the join and silence at both ends. It found two cuts
      that were 20 ms short and the silence in Jetstream Joyride, all put right*
- [x] Another track each time the music starts, never the same one twice running. *Eight starts in a browser, and three matches, each after a reload*
- [x] Only one track of a choice is kept ready, because each takes tens of megabytes once it is opened
- [x] One list of every track: `tracks` in `content/config/audio.json`. *Test: a track in `assets/audio/` that is not in the list fails*
- [x] The Music tab: every track, a tick for each place, and one Save for all of them. *Test: `audio-tool`*
- [x] "Hear the join", which plays the last four seconds and goes round
- [x] The moments, such as "Super goal!", play over the track that is on
- [x] The Sounds tab: rows that line up, Play or Stop on what goes round, and no scrolling at 1440 by 900. *Pictures looked at*
- [x] `docs/game/audio/` and `docs/game/tools/` say how it works now

## Decisions

- **Matches play all nine that are ticked.** The menu still plays only Sporty, because the owner chose it.
- **A tick instead of "Surprise me".** That was there for an hour: a choice with every track in it. Ticks say the same, and show it.
- **An author's own loop is left alone** where it is a whole number of bars. Cutting it again can only make the join worse.
- **Tabs in this tool,** though tools have none: choosing music is a job of its own.
- **After a reload the same track can come twice.** What was played last is not saved.

## Left out

- Louder or softer for each track. They are levelled alike, and a place has one volume.
- Music that belongs to an arena or a country. Nobody has asked for it.

## Done when

- [x] More than one match in a row does not sound the same. *In the browser, by which file was played*
- [x] Every track can be seen, heard and ticked on one page. *Test and pictures*
- [x] Every track has been listened to. *The owner, 30 December: happy with them all*
