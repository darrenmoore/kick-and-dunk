# 065 Campaign

**Finished 2026-12-30.** What only a person can say is in [qa-1](../../active/qa-1/README.md).

Her team goes round the world. In each country they play the home team, and winning teaches them a new move.

**At the end:** she presses Campaign, sees her team on a map, plays the next country, gets a stamp in her passport and a new
move, and carries on tomorrow from where she stopped.

**Where we are,** 30 December: the whole tour can be played from the map to the cup, and the owner has. Learning moves, the gold stamps and Thailand's own party are
there too. What is missing is **playing it with her**: the lines for that are in `../../active/qa-1/`.

Needs 030 (moves), 035 (styles and assist) and 031 (lessons), which are all done. Read first: `docs/game/moves/`, `docs/game/match/`,
`docs/game/ai/`, `docs/game/arena/new-arena.md`.

## Two ways to play

The owner decided this on 28 December.

| | Campaign | Arcade |
|---|---|---|
| Who | One person | One or two people (100) |
| Moves | Starts with the basics and learns the rest on the way | All of them, from the start |
| What to play | The next country, or one she has been to | Anything: arena, teams, length, difficulty |
| Kept | How far she is, stamps, moves learnt | The last set-up |

The title screen has Campaign and Arcade, one under the other, then Practice, How to Play and Settings. Nothing in Arcade is ever
locked because of the campaign.

## How a country goes

1. **The map.** Her team's bus or plane goes to the next country. One button: Play.
2. **Hello.** The home team's captain, close up, says one short line and shows off their move.
3. **The match.** Their captain really uses that move against her, so she sees what it is good for.
4. **She wins:** a stamp in the passport, and the captain teaches her the move. She does it once, with no defender and the right
   button on the screen, and has it from then on.
5. **She does not win:** "So close! Again?" Nothing is lost. 035 quietly gives her a little more help each time.

Each country also has one small challenge for a gold stamp, such as "Score after a wall pass". It is never needed to go on, and brings a second move.

## The tour

Four countries and a final, about two minutes each, slowly harder. The owner chose four for now on 29 December. The others wait in
`../../parked/140-more-countries/`. She starts with run, pass, shoot, throw, header, jump shot, tackle and jump. The places are drawn with
fondness: landmarks, landscape, weather. No jokes about people.

| | Country | The place (arena) | Winning teaches her | Gold stamp, and the second thing they teach |
|---|---|---|---|---|
| 1 | Thailand | Golden temples by the river, lanterns (`river-lanterns`) | Wall Run | Score after a wall pass: Bicycle Kick, as in sepak takraw |
| 2 | Japan | Blossom and a snowy mountain (`blossom-hill`) | Dodge | Dodge three players: Sliding tackle |
| 3 | USA | A roof among skyscrapers (`skyline-court`) | Slam Dunk | Two dunks: Mega Dunk |
| 4 | Brazil | A beach court by the bay (`carnival-bay`) | Rainbow Flick | Flick over two players: Rocket Kick |
| 5 | The final | Sunset City, at home, with everybody she met in the crowd | The cup | Use five different moves |

So there is a reason to go back to a country, and nothing is needed to go on. Every place can be picked in Arcade too.

## A country is a file

`content/tour/<id>.json`: name, flag, where it is on the map, arena, their team (name, badge, colours, players, captain), the
kind of match, how hard and in what style they play (the numbers from 0 to 1 in 035), the move, the gold stamp, and the captain's lines. The order is a list in `content/config/tour.json`.
Adding a country is adding a file and an entry, and the map shows it.

The gold stamps are a list too: each is a small rule that listens to a match's events, as the sounds do.

## Each country plays differently

With the numbers of 035, a first guess: Thailand is friendly and likes the ball in the air, Japan passes quickly, the USA throws at the hoop,
Brazil is all tricks. The final has a bit of all of them.

Each also has a kind of match of its own: a short one, first to five, hoops that count more, goals that count more, and four a side
(`docs/game/campaign/README.md`).

## Steps

- [x] The title screen with Campaign and Arcade
- [x] One country all the way through: map, hello, match, stamp, move
- [x] A match is told which moves each side has: what she has learnt, and the captain's one move
- [x] Saving how far she is, behind one small module, so that 085 can later keep one for each person
- [x] The passport, with room for stamps still to come
- [x] Learning a move: a moment on an empty pitch until she has done it once, with the lesson from 031. Any time later from the passport, too
- [x] Teams of other colours and badges than wolf and dragon, still easy to tell apart from hers on every floor
- [x] The four arenas: `river-lanterns`, `blossom-hill`, `skyline-court`, `carnival-bay`
- [x] The four countries and the final: map, hello, match and stamp. Everybody she met watches the final, and winning it brings the cup
- [x] A party of its own for each country (058). Thailand has paper lanterns, Japan balloons, the USA a shower of balls and Brazil a disco
- Play it with her (in `../../active/qa-1/`)
- [x] Going back to a country she has won, for fun
- [x] An end worth getting to: every captain beside her and the cup, a medal in the passport, a banner behind her plane and the cup on the title
- [x] The gold stamps: a rule for each in `GOLD_RULES`, and the match hands its events over
- [x] `docs/game/campaign/`: how to add a country, a gold stamp, a team. Gotchas

## Decisions

- **No coins, lives, energy or points to collect here.** A stamp and a move are the prize.
- **She can stop at any time,** and is never sent back.
- **The captain's lines are words on the screen,** one sentence each. The family can record them later at `/tools/audio/`.
- **Nothing outside the Campaign is ever locked.** Every move of 030 is there in Arcade from the start.
- It is made for one person. Two together against the world could come later: nothing here should stop it.

## Done when

- [x] A script plays the whole tour, losing some matches on the way, and never gets stuck (`tests/e2e/campaign.spec.ts`)
- [x] A test finds a country whose arena, team, move or gold stamp does not exist
- [x] She is as far as she was after a reload
- [x] The clumsy script wins the first country about 9 times in 10 and the final about 4 (75 and 30 of 80 on 30 December, with the moves she would have by then and without quiet help)
- She wants to know which country is next (owner): in [qa-1](../../active/qa-1/README.md)
