# Profiles: who is playing

Up to five people. **To the player each of them is a team:** a name, colours, a badge, and their own player as its star, with things of their own. On the title,
Teams shows them all: a press on one makes it them who plays, and opens [their own player](../my-player/README.md) to dress up. "Our team" there changes the team.

```text
src/game/profiles/
  who.ts          the ids: who played last, first and second, and who has been taken away. Imports nothing, so anything can ask it
  profiles.ts     everybody with their name, look and colour. Adding somebody, and taking somebody away
  faces.ts        the round faces on cards, and the card with a plus
  who_page.ts     "Who is playing?", for Arcade and for Teams on the title
  new_player.ts   a look, a name, "That is me!", and then team_pages.ts. Nobody is there until all of it is done
  team_pages.ts   colours, badge and name, one question at a time, for a new team and for changing one
  copy.ts         the copy on the server: gets it when the game opens, notices what changes, and sends it
  together.ts     who wins when the browser and the server differ. Only decides: no browser and no server in it, so change the rules here
  person.ts       what is copied of a person, and which ids there can be. The server uses it too
  stores.ts       reads and writes what the browser keeps
  server.ts       asks the server
server/progress.ts             /api/progress: one file for each person, content/progress/<id>.json
content/config/profiles.json   how many at most, which looks somebody new can start from, and the badges, colours and names for a team
```

Two people choosing at once is Arcade's: `src/game/arcade/join.ts`, and [Two people](../match/arcade.md#two-people).

## How it works

- **A profile is whoever has a player of their own.** The list is the keys of `kick-and-dunk.my-player`, so there is no second list that could disagree.
- **Each kind of thing is kept in its own place, under the id of the person**: looks, the tour (`campaign/progress.ts`) and stars (`training/kept.ts`). They ask
  `who.now()` each time, so changing who plays needs no reload.
- **The first person has the id `one`**, and with it everything that was done before there were profiles.
- **Nobody is asked before the Campaign or Practice.** Whoever played last goes on. With no profiles at all, she is the star of her team.
- **Taking somebody away deletes nothing.** Their id goes into `gone` in `kick-and-dunk.profiles`, and a grown-up can take it out again.
- **It is kept in the browser, and the server has a copy**, so `localhost:5280` and `localhost:3280` have the same people. Who played last stays in the browser.

These belong to the computer and not to a person: the last match in Arcade, how each opponent went, controls and volumes.

## The team of a person

It is kept with their player, as `club` in `kick-and-dunk.my-player`, so the copy on the server has it too. It is a name and two ids: `badge` and `color` in
`profiles.json`. Whoever had a player before there were teams has one worked out from that ("Sky FC", for the first person in the colours of the team they had chosen), until they make their own.

- **`teamOfPerson()` in `src/game/my_player/team.ts` gives an id**, such as `club-one`, that works wherever the id of a team does: `team()`, `rivalsOf()`, kits, the scoreboard.
  It tells `lookup.ts` what the team looks like now (`enrol()`). Always get the id there, and never make one up from the id of a person.
- **`teamIds()` are only the seven to play against.** Ask `isTeam()` whether something is a team, and `isOwnTeam()` whether somebody made it.
- **`peopleOf(team)` in `src/content/squads.ts` says who is in a team.** One that somebody made borrows the players of its colour's `mates`, in its own shirts. It never meets that
  team, or somebody would be on the pitch twice. Looking through `savedCharacters()` for a team finds nobody in one of these.
- **Two people against each other** each bring their own. If the colours are `near`, the second one changes shirts, as visitors do in football, and if both have the same `mates`, the second
  one borrows others: `teamAgainst()`. That is only for the match, and has an id of its own.
- **A saved game has the teams in it** (`start.teams`), as they were then.

**Another badge:** draw it as in [../library/adding.md](../library/adding.md#a-team-badge), and add it to `badges`. **Another colour:** an entry in `teamColors`, with `mates`, a kit for a player
and for a keeper, `looksLike` for the usual teams it could be taken for, and `near` for the other colours. Without a kit it has that of its `mates`. `npx vitest run own-team` says when two
shirts are too much alike. There are 12 of each, and that is what fits on the page.

## The copy on the server

The game keeps everything in the browser and knows nothing about the copy. `copy.ts` works beside it:

- **When the game opens**, `profiles.ts` waits for the server's copies, at most 1.5 seconds, before anything reads the browser. A second tab first waits for one
  that is still opening. Without the server, or with an old one, the game goes on as if there were no copy.
- **Every second, and when the page closes**, it looks for what has changed and sends that person. A server that did not answer is left alone for 30 seconds.
- **Each save has a number one higher** than the last one both agreed on. If the server has a newer one it refuses and answers with that. The two are put together and
  sent again, so looking for a newer copy and saving are one step.
- **What is earned is never lost**: stamps, gold, moves and stars of both sides count. Of a name, a hat, or where the plane is there can be only one: whichever
  side changed it, and the newer change when both did. Something missing never means that it was deleted.
- **Two different people with one id both stay.** `born` in the file says who is who. It is made up together with their player, so stars that nobody had a player
  for yet go to whoever has that id. The one in the browser gets a new id when the game opens, but only if no other tab has it open. Until then neither is touched. When there are too many to show, whoever has earned the least is marked as gone.
- **A browser driven by a script asks and writes nothing.** `navigator.webdriver` says so. Never hide that in a test, or it plays as her.

In the browser, `kick-and-dunk.copies` is what was last agreed. `kick-and-dunk.before-copies` is everything as it was before the server first changed something.

### For a grown-up

Close the game everywhere first, then open the file in `content/progress/`. Keep a copy of that folder now and then: it is not in git.

- **Somebody taken away by mistake:** change `"gone": true` to `false`. If five are showing already, take another one away first, or one will be marked as gone again.
- **A file with a mistake in it** is called `one.broken-1.json` from then on, and a new `one.json` is made from what the browser has. To use the broken one, repair it
  and put it in the place of `one.json`, with a `save` that is higher than the one there.
- **Deleting a file does not delete the person.** The next browser that knows them sends them again.
- **Stars or stamps taken out of a file come back**, because the browser still has them.

## Give a person another thing of their own

1. Copy `src/game/training/kept.ts`: one entry in the browser with a part for each id, and `who.now` as its second argument. What is broken has to count as not there.
2. For the copy on the server, add it to `PARTS` in `person.ts`, to `thingsOf` in `together.ts`, and to `KEYS` and `readTexts` in `stores.ts`.
3. If it is earned, say in `EARNED` in `together.ts` how two of them are put together. Otherwise the newer one replaces the older.
4. Add it to `tests/unit/profiles-copy.test.ts`: both sides changed, and two people with one id.

## Traps

- **Never use an id again.** Somebody new would get another one's stamps. `add()` takes one higher than the highest there has ever been.
- **The game's stores read the browser only once.** When something newer comes from another tab or the server during play, they still write what they remember, for
  everybody. `look()` in `copy.ts` puts that right, once a second. What came in is only seen after a refresh.
- **Playing in two tabs within the same second** can still lose what one of them did in that second, because each writes everybody over the other.
- **`profiles.ts` waits at the top of the file** (`await`), and with it everything that imports it. Nothing that `copy.ts` imports may import `profiles.ts`.
- **No tool or test can show the copy working in a browser**, because those are driven by a script. The tests use the real server and stores without one. After a change here,
  open the game yourself at both addresses.
- The faces are drawn by three.js, so import `faces.ts` and the pages only when they are needed. `who.ts` and `profiles.ts` are on the title at once.
- A test in the browser starts with nobody, so Arcade asks "Who are you?" first. `/?arcade` goes straight to the match screen.
