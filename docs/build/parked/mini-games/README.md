# Mini games

Short games of about a minute, each seen from its own camera, so that each one feels like another game and not another match.

**At the end:** a Mini Games button on the title opens a page with eleven small games: five for one or two people, and six that need two. Any of them can be
taken out by deleting its folders, and a new one shows up in the menu by itself.

**Parked until the owner says start.** The games and the place of the button are agreed. Nothing is built.

| Read | For |
|---|---|
| This page | What was decided, the order, and when it is done |
| [technical.md](technical.md) | How it is built: folders, JSON, the contract, what to reuse, what is missing, traps. **Read all of it before writing code** |
| [games.md](games.md) | Each game: rules, buttons, camera, what it borrows, what is new, and its first version |
| [concept/](concept/) | The scratch page that made the pictures: working positions, poses and cameras to copy from |

Then the parts of `docs/game/` that technical.md names, and the skills `game-feel`, `style` and `test`.

The pictures were staged with the real players, arenas and goals. They show how it could look, and none of it is in the game.

## Decisions

The owner, 30 December 2026:

- **Another camera for each,** such as behind the player for penalties, "so it actually feels different too".
- **Challenges for two people, side by side,** "like nintendo ones". Balancing a ball on the head is the owner's own idea.
- **Yes to eleven:** Penalty Heroes, Hoop Rush, Ball Bowling, Trick Trail, Colour Floor, Balance Battle, Copy Coach, Freeze!, Ball Bump, Hurdle Dash, Wobble Carry.
- **No to Dunk Show** (three dunks for judges).
- **The link goes on the title.**
- **Modular:** "so we can remove them if they do not work or suck", and "if we add more they'll automatically show up in the menu".
- **Generic code,** because "this might improve various parts of the actual game too". What the match can get out of it is in [technical.md](technical.md#what-the-match-gets-out-of-it).
- **JSON for the settings,** each game in a folder of its own.

## Where the link goes

On the title, under Arcade, in the same purple. Campaign stays yellow. Practice, Teams and Settings are the row under it, as [design](../../active/design/README.md) has it. That is
six buttons, the most that `docs/game/style/` allows, so **How to play has to have left the title first**. Until then the games open from an address, `/?mini`.

![The title with Mini Games under Arcade](title.jpg)

It opens a page with a picture of each game, so she sees what it is without reading. There are two tabs, "1 or 2 players" and "2 players", which L1 and R1 turn.

![The tab with the five games for one or two](pick.jpg)
![The tab with the six games for two](pick2.jpg)

## Order

Each step ends with something to play. **Stop after 3 and after 5** and let them play: if a game is no fun, take it out before building more like it.

- [ ] 1. **The frame, with Penalty Heroes, kicking only.** Opens at `/?mini=penalty-heroes`. The folders, the JSON, the contract, the runner and its tests from
      [technical.md](technical.md). No menu, and no best score yet
- [ ] 2. The end of a game: who won or how many, a small party, Again and Back
- [ ] 3. **She plays it.** Is the camera as much fun as it looks? Is aiming easy enough? Write down what happens in `../../done/initial/PROGRESS.md`
- [ ] 4. **Balance Battle.** It proves two people side by side, and that a second game needs no change to the frame
- [ ] 5. **They play it together**
- [ ] 6. The page with the games, and the button on the title when it has room
- [ ] 7. Best scores for each person
- [ ] 8. Penalty Heroes, saving
- [ ] 9. The rest, one at a time, the least work first: Hoop Rush, Copy Coach, Colour Floor, Freeze!, Hurdle Dash, Trick Trail, Ball Bowling, Ball Bump, Wobble Carry

A game that turns out dull is taken out, not polished. That is what the folders are for.

## Questions for the owner

Go on with the default until they answer.

| Question | Default |
|---|---|
| Can she play the games for two against the computer when she is alone? | Not at first. The contract leaves room: `players.least` becomes 1 when a game has a computer player |
| How do two people play the first five? | Taking turns, except Colour Floor, where both play at once |
| May the real match use a penalty shoot-out for a draw? | Not without asking. It changes the match |

## Left out

- Dunk Show. Its picture is gone, and `dunk` in [concept/stage.ts](concept/stage.ts) still draws it.
- Coins, unlocking and prizes to buy: the owner dropped them for the whole game.
- A tournament of several games in a row. A good idea for later, when there are enough that are fun.
- Playing a mini game again from a saved file. The same presses give the same game, so it can be added later.

## Done when

- [ ] A test takes every game that is in the folders, plays it to its end without a screen, and nobody had to add the game to the test
- [ ] Taking out any one game's folders leaves the typecheck, the tests and the menu working. Tried by hand with one of them
- [ ] With no games at all, there is no Mini Games button and nothing breaks
- [ ] Each one can be played with only a controller, and each one for two on one shared keyboard
- [ ] Old saved matches still play out the same: `npx vitest run saved`
- [ ] The title and the new page pass `tests/e2e/buttons.spec.ts`
- [ ] `docs/game/mini-games/` says how it works and how to add one, and `docs/game/README.md` names it
- [ ] Each game is understood from its picture and one line of words (owner)
- [ ] An eight-year-old and a grown-up both win now and then (owner)
- [ ] She asks for another go without being told to (owner)
