# 085 Who is playing?

Up to five people, each with their own face and name. The game remembers who was playing, one person or two.

**At the end:** she presses "2 players", they each pick their face, and after a refresh both are still there.

It comes after 100, 033 and 036. Coins were dropped, so leave them out of the pictures. Read first: `docs/game/library/` (the menu pieces), `docs/game/content/`, and what 100-two-players wrote about
seats. Pictures: [title.png](../../parked/pictures/title.png),
[who-is-playing.png](../../parked/pictures/who-is-playing.png), [two-players.png](../../parked/pictures/two-players.png),
[new-player.png](../../parked/pictures/new-player.png).

## How it goes

1. **The first time,** the title screen is the usual one. It asks nothing.
2. **She chooses a game.** "Who is playing?" comes up: a big face for each person, and "New player" at the end. With
   nobody there yet, it goes straight to New player.
3. **New player:** she picks a look from the ten players, types her name, and presses "That is me!".
4. **Two players** take turns: "Player 1, who are you?", then "Player 2, who are you?". The first one's face stays there with
   P1 on it and cannot be picked twice. Back goes to Player 1 again.
5. **From then on it remembers.** The title screen shows the faces and names at the top right. Choosing a game starts
   it without asking. The yellow button is whichever she chose last, "1 player" or "2 players".
6. **"Change"**, beside the faces, asks again. It is one press up from the yellow button.

It only ever asks for who is missing. If one person was playing and she presses "2 players", it asks for Player 2. If two
were playing and she presses "1 player", Player 1 plays, and Player 2 is still remembered for next time.

## Steps

- [ ] A profile: an id that is never used again, name, number, and their player, which starts as a copy of one of the
      ten, or as what 036 has saved. How far the campaign is, and the stars of 031, move in too
- [ ] Saving, as in Decisions below
- [ ] Who is playing: a big face for each, their name under it, and "New player" while there are fewer than five
- [ ] New player: ten looks, a name of up to 10 letters that starts as the look's own name, and "That is me!"
- [ ] The title screen: faces, names and "Change"
- [ ] In a match, Player 1 and Player 2 are their own players, with their name and number, in their team's kit. A
      computer player with the same look is swapped for one that nobody has
- [ ] In Settings, "Players": change a name, or take somebody away. Taking away means holding the button for three
      seconds while it fills up, so it cannot happen by mistake
- [ ] `docs/game/profiles/`: what is in one, how to add something to it, how saving works. Gotchas

## Left out

Passwords, more than five people, a picture from a camera, and typing with a gamepad. Controls and volumes stay as they
are: they go with the seat and the computer, not the person.

## Decisions

- **Five at most,** so that every face fits in one row, big, with nothing to scroll.
- **The name starts filled in,** so a gamepad alone gets all the way through. Changing it needs the keyboard.
- Each person has a colour behind their face, from a list, so that two people with the same look can be told apart.
- **Nobody's things are really deleted.** Taking a person away only marks them as gone in their file and makes room for
  another. A grown-up can take the mark out again.
- An address that goes straight into a match, as our checks use, never asks. It plays as it does today.

**Saving.** Losing her things would be the worst bug in the game.

- **It is kept in the browser,** as the controls and volumes are, so the game still works without the server.
- **When the server is there, it keeps a copy too:** one file for each person, a new kind in `content/progress/`. A browser
  forgets when somebody clears it, and it keeps `localhost:5280` and `localhost:3280` apart, so without the copy
  `npm run dev` and `npm start` would have different people. Leave the folder out of git, and out of the files the game
  bundles.
- **The newer copy wins.** Each save has a number one higher than the last. Look for a newer copy before every save too,
  because the game can be open in two tabs.
- **A saved file that cannot be read is kept** under another name, never overwritten.
- **A browser driven by a script never reads or writes the server's copy** (`navigator.webdriver` says so). Otherwise
  every check we run would play as her.
- Who was playing last is remembered in the browser only.

## Done when

- [ ] Tests cover: at most five, nobody picked twice, somebody taken away makes room, and asking only for who is missing
- [ ] Tests cover, without a browser: the newer of two copies wins, and a broken file is kept
- [ ] A browser test makes two people, refreshes, and starts a two-player match without being asked again
- [ ] After a match played by a script on the dev server, `content/progress/` is exactly as it was
- [ ] It all works with only a gamepad, and with one each
- [ ] She makes herself and the owner without help (owner)
