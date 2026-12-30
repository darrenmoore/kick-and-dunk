# 085 Who is playing?

**Finished 2026-12-30.** What only a person can say is in [qa-1](../../active/qa-1/README.md).

Up to five people, each with their own face and name. The game remembers who was playing, one person or two.

**At the end:** she and the owner each have a face and a name, and after a refresh both are still there.

## Where we are

30 December: everything is built, also the copy on the server, and tested. How: `docs/game/profiles/`. 

Pictures: [title.png](../../parked/pictures/title.png),
[who-is-playing.png](../../parked/pictures/who-is-playing.png), [two-players.png](../../parked/pictures/two-players.png),
[new-player.png](../../parked/pictures/new-player.png).

## How it goes

1. **The title** shows who is playing in the top left. It asks nothing.
2. **Arcade** asks one or two, and then who (086). With nobody there yet, it goes straight to somebody new.
3. **Somebody new** picks a look from ten, has a name already, and presses "That is me!".
4. **The Campaign and Practice** go on as whoever played last, without asking.
5. **Profiles** shows everybody. A press on a face makes it them who plays, and there they can dress up, change their name, or be taken away.

The owner changed this twice on 29 December: one or two is asked in Arcade and not on the title, and "My player" became "Profiles", as easy as on a Nintendo.

## Steps

- [x] A profile: an id that is never used again, name, number and their player. The first one has what 036 saved, the tour and the stars
- [x] Saving on the server too, as in Decisions below
- [x] Who is playing: a big face for each, their name under it, and "New player" while there are fewer than five
- [x] New player: ten looks, a name of up to 10 letters that starts as the look's own name, and "That is me!"
- [x] The title screen: the face and name of who is playing, in the top left. A sign, not a button: they are changed in Profiles
- [x] In a match, both are their own players, with their name and number, in their team's kit. Players like them are the last to be used
- [x] Changing a name, or taking somebody away, on their own page
- [x] `docs/game/profiles/`

## An idea, not asked for

"Help to the ball" (037) is one setting for the whole computer. It could be each person's own, so that she keeps it when a grown-up turns it off.

## Left out

Passwords, more than five people, a picture from a camera, and typing with a gamepad. Controls and volumes stay as they
are: they go with the seat and the computer, not the person.

## Decisions

- **Five at most,** so that every face fits in one row, big, with nothing to scroll.
- **The name starts filled in,** so a gamepad alone gets all the way through. Changing it needs the keyboard.
- Each person has a colour behind their face, from a list, so that two people with the same look can be told apart.
- **Nobody's things are really deleted.** Taking a person away only marks them as gone and makes room for another. A grown-up can take the mark out again. So a
  question, with "Keep" chosen already, is enough, and nobody has to hold a button for three seconds.
- **In Profiles and not in Settings,** because that is where the people are.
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

- [x] Tests cover: at most five, nobody picked twice, somebody taken away makes room, and who played last is remembered
- [x] Tests cover, without a browser: the newer of two copies wins, and a broken file is kept
- [x] A browser test makes two people, refreshes, and both are there with their own things
- [x] After a match played by a script on the dev server, `content/progress/` is exactly as it was. `profiles.spec.ts` checks it on the server of the tests, with
      somebody's file already in the folder, after a new profile and a match
- [x] It all works with only a gamepad, and with one each
- She makes herself and the owner without help (owner): in qa-1
