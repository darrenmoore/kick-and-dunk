# Gotchas: sound

**Nothing plays until something is clicked.** Browsers keep a page silent until the first click or key.
Music asked for before that starts at the first click. Other sounds from before it are dropped, or they would
all go off together.

**No sound with only a gamepad.** Its presses are tried too (`presses.ts`), but a browser may not count them. The music then
begins at the first click or key.

**Everything stops when I look at another tab.** On purpose. It carries on when you come back.

**A test or a script hears nothing.** The same rule: click with Playwright, do not call `.click()` in the
page. `#meter i` has the loudness this moment in `--loud`, which is how the browser test knows a sound came out.

**A loop has a hiccup.** It is not a whole number of bars, or `--from` forgot the blend. `add.mjs` cuts to the
sample itself because letting ffmpeg cut an ogg came out 9 ms too long, enough to trip the beat.

**A loop is just as loud whatever `strength` it is given.** It is looked at only when the loop begins, so loops do not use it.
`setLoudness()` changes one that is already going, softly.

**A sound is missing now and then.** `gap` left it out because it came too soon after the last one, or `most`
ended the oldest to make room. Both are in the sound's file.

**A sound is quiet however far I turn it up.** Every recording has the same loudness for its loudest tenth
of a second, so a clip with one sharp click in it leaves the rest quiet. Cut the click off, then add it again.

**It crackles, or everything pumps up and down.** Too much is loud at once and the limiter is working hard. Turn
things down instead of up.

**The volumes in `audio.json` do nothing.** They are only the starting point. This computer remembers its own
once a slider has moved: clear `kick-and-dunk.volumes` in the browser's local storage.

**The microphone does not work.** The browser asks once and remembers a no: the picture next to the address
switches it back on. It only works at `localhost`, not at this computer's network address, because browsers
refuse microphones to pages without https.

**An agent cannot hear.** It can check length, loudness, joins and that nothing distorts, not whether a sound
is fun. Say so, offer two or three takes, and let the owner and their daughter pick.
