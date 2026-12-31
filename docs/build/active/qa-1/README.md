# QA 1

Things that are built and still have to be tried. The folders they come from are in `done/`, so this is the only place to tick them.

**At the end:** every line is ticked, or has become a fix. Then this folder moves to `done/`, and new checks go in `qa-2`.

- **Tick a line only when it was really done,** with the date and who or what checked it.
- **Something wrong?** A small fix is made straight away. Anything bigger becomes a line in the small wishes in `../../parked/README.md`, or a folder of its own if the owner agrees.
- The number in brackets is the folder it came from. What people say while playing goes in `../../done/initial/PROGRESS.md`, under "Play sessions".

## Two people playing

They played three matches on 29 December, games 28 to 30. What came out of it is in `../../done/initial/PROGRESS.md`.

- [x] Both can join with two controllers (100). 29 December: both steered with a stick in games 28, 29 and 30
- [ ] Both can join with one controller and the keyboard (100)
- [ ] Both can join on one keyboard without help: the first presses a key on their half, the second one on theirs (100)
- [ ] Both run, run faster and shoot at once on the real keyboard. Hold it all in Settings, Controls, Change buttons first: does every key light up? If not, other keys or a controller (100)
- [ ] The keys of the two halves are comfortable: hands do not cross, and M and the space bar are good for running faster (100)
- [ ] On one keyboard, both move round the pause card and press Again with their own keys, without being told (100)
- [ ] When one of two stops the game, the other's tapping does not start it again, and Carry on does not feel slow (100)
- [ ] The comma and the full stop on the key pictures can be read from the sofa (100)
- [ ] After closing and opening the game, the keyboard and the PS4 controller are still whose they were. With two controllers of one kind both are asked (100)
- [ ] Each one always knows which player is theirs, also when the two stand on each other (100)
- [ ] The tackle is fair between two people who both want the ball (100)
- [x] They play a whole match (100). 29 December: all three went on until full time
- [ ] Both want another one afterwards (100)
- [ ] She gets both of them from the title into a match without help: 2 players, a controller each, a face each (086)

## Her, playing

- [ ] She can start a match without help, and asks for another (029)
- [ ] She can win on easy against the computer. So far she has played only against a person (040)
- [ ] She does a flick and a dunk in a real match after her lessons in Practice, without being told (030, 031)
- [ ] She has made herself in Teams and shown somebody (036)
- [ ] She makes a team, with a name, colours and a badge, and shows somebody (teams)
- [ ] She makes herself and the owner without help (085)
- [ ] She has picked a team and can say why (034)
- [ ] She plays the Campaign, and wants to know which country is next (065)
- [ ] She learns a captain's move after a win without help, and does it in the next match (065)
- [ ] She finds a move that she left for later, behind Passport and My moves (065)
- [ ] She goes back to a country for its gold stamp, because of the words on the map (065)
- [ ] She likes Thailand's lanterns, and they are pretty on the TV too (065)
- [ ] She has a favourite pitch size (032)
- [ ] She finds a big pitch and the arena she wants in Arcade without help (033)
- [ ] She has a favourite view, and nobody feels sick (055)
- [ ] She has not noticed the quiet help when she is losing. The owner has not either, without looking (035)
- [ ] The goal celebration gets a reaction (027, 060)
- [ ] She says "I got the bus!" (058)
- [ ] Kicking the ball about alone is fun for five minutes (020)
- [ ] She has made a player herself, at `/tools/character/` (001)

## The owner

- [ ] Solid yellow is the one button to press, and what is switched on has a yellow edge and a tick: plain on the TV, in Settings and Teams (038)
- [ ] The help to the ball never feels as if somebody else is steering (037)
- [ ] In the next matches two a side, at least 3 in 4 throws from the keeper arrive: `node scripts/passes.mjs` and the number of the game. It was 11 of 22 in
      game 28 (037)
- [ ] With five a side, her teammates feel like a team: they pass to her, run ahead, and "Here!" is a help and not in the way (040)
- [ ] With "Change player" on in Settings, in a match of five a side, nobody ever asks "where am I?" (045). The help to a pass (037) is there now as well, so
      say whether this is still missed
- [ ] The small names over the others are a help and not in the way, with five a side and on the TV, and can be read from the sofa (050)
- [ ] Five a side is fun on easy and on medium, and hard is hard but fair (050)
- [ ] Open the game by hand at `localhost:5280`, make somebody, and look whether `content/progress/` has their file. Then the same people are there at
      `localhost:3280`, after `npm run build` and `npm start` (085). No test can do this, because a browser driven by a script never uses the copy
- [ ] The end screen looks right on the TV (038)
- [ ] Practice is easy to find your way in, now that it shows one group at a time (031)
- [ ] The pages of Arcade can be read on the TV, and the bottom of the picture no longer flashes (033, 086)
- [ ] The lessons can be read on the TV from the sofa (031)
- [ ] The buttons in Practice are the PlayStation ones with the PS4 controller, also through Sunshine and Moonlight (031)
- [ ] It is always plain who is on her team, whichever two teams play (034)
- [ ] With sound on, the excitement is not too much, too little or too loud, and somebody watching says "ooh!" (057)
- [ ] The effects and big words look right, at `/tools/library/` (025)
- [ ] The sounds picked together, at `/tools/audio/` (060)
- [x] Every track heard, at `/tools/audio/#music` (music, 060). 30 December: the owner checked them all and is happy with them all
- [x] No track has a bump where it goes round (music). 30 December: passed by the owner
- [ ] An agent was told about a moment by the number of its game, and found it (028)

- [ ] From the sofa, with the controller, it is plain at once that Campaign is chosen, also when the game has only just been opened (070)
- [ ] The sound of Back out of Settings is a nice one (070)
- [ ] Going into a group in Practice feels like moving into it (070)
- [ ] Leaving the title is quick now and still fun: they jump, and the wipe comes over them. `cheerMs` in `content/config/showcase.json` (design)
- [ ] The bottom of the Practice page no longer flashes on the TV (070)
- [ ] The replay of a great goal is fun and not a wait, also the tenth time. Too often or too seldom: `replay` in `content/config/camera.json` (070)
- [ ] With two controllers, a button of either person skips the replay (070)
- [ ] They have talked first, and started the match themselves (match-start)
- [ ] The reminder after ten seconds sounds nice and is not a nag (match-start)
- [ ] On the real controller, clicking a stick does not start the match (match-start)
- [ ] On the TV, nothing is cut off on any screen and everything can be read from the sofa (design)
- [ ] She is shown each screen and asked "what would you press?" and "how do you get out?" She knows both at once, without help (design)
- [ ] Every screen with only the real controller. The arrow keys get to everything, and a script went through four screens with a pretended one (design)
- [ ] She does Give and Go in a match without being told (catch-and-surprises)
- [ ] The golden hoops get people running, and nobody asks what is going on (catch-and-surprises)
- [ ] When a match drags, the slow clap sounds friendly and in time, and does not nag. Then the present: she runs for it, and notices that she is faster (catch-and-surprises)
- [ ] A match that was nearly lost has had an exciting end (catch-and-surprises)
- [ ] The dodge comes up more often than 7 of the 189 moves of before: `node scripts/game.mjs` (catch-and-surprises)
- [ ] A whole match on the TV, through Sunshine and Moonlight, stays smooth, also with the fireworks after a goal. If not, the steps are in
      [optimisations](../../done/optimisations/README.md) (optimisations)

## An agent can do these

- [x] Every move works from `/tools/moves/` and in play, and none leaves the player stuck (030). 30 December: a script opened all ten in the tool, and each came
      off. In 40 matches played without a screen all ten were done, about 1,400 times together, the dodge 70 times and the slam dunk 27. The longest took
      0.95 seconds, and nobody stood still for more than 0.8 seconds after one
- [x] Frames a second on the Big pitch, five a side, on a quiet computer (032). 30 December, a script on this computer (Intel UHD 630): 60 a second for the first
      seconds of a match, at 1280 by 720 and 1920 by 1080, on High and on Low, and no picture took longer than 17 ms. Not measured on the TV
- [x] Arcade on Low and with Calm on, at 1024 by 768, 1280 by 720 and 1920 by 1080, with the longest names we have: nothing cut off, nothing on top of
      something else (033). 30 December: a script measured the words and buttons on 8 pages at each size, and the pictures were looked at. The kinds of match
      did not fit on their cards. They have smaller pictures and names now, and `buttons.spec.ts` watches it
- [ ] The number, the team and the ball are easy to see from the game camera, whatever her player wears. Two outfits were looked at in a match and were
      fine. A cape covers the number on her back (036)
- [ ] Ten dressed-up players are as smooth as plain ones, in a real match and on the TV. Not quite, on a test page at 1920 by 1080: about 11.3 ms a
      picture with as much on as possible, 9.3 ms without. 16.7 ms is the limit for 60 a second. Fewer triangles in the big things would help (036)

## Done

- [x] A real PS4 controller works, plugged in by USB (020). The owner played a match with it on 2026-12-28
