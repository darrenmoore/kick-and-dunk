# Teams

Whoever plays has a team of their own, as in football games: a name they type, a symbol, colours, and their own player as its star.

Built on 30 December. What a person still has to try is in [qa-1](../../active/qa-1/README.md).

**At the end:** she makes "Thunder Cats" with a purple shirt and a cat on it, and that is what the scoreboard, the end screen and the passport say.

Read first: `docs/game/profiles/`, `docs/game/my-player/`, `docs/game/match/arcade.md` ("Her team") and `docs/game/campaign/` ("Who is at home").

## What is wrong now

The owner, 30 December: a profile should be a real team, and whoever makes it chooses its name, colour and symbol. Now a profile is one person, and which of the
seven teams is hers is one choice that everybody on the computer shares.

## Steps

- [x] A team for each profile: name, symbol, colour. Kept with the profile, also in the copy on the server
- [x] The game can play with it: kit, light of the end, who it can meet, teammates
- [x] Saved games know the team, also after it was changed
- [x] Making a team and changing it, in Teams on the title
- [x] The name and symbol on the title, the scoreboard, the end screen and the passport. On the map the plane has the colour
- [x] "Our team" goes from Arcade and the map for whoever has a team of their own
- [x] Two people, each with their own team
- [x] The pages in `docs/game/` say how it works now

## Decisions

- **The seven teams stay,** to play against. Whoever has no profile still plays as one of them.
- **Everybody there is now keeps their player, stamps and stars,** and gets a team that they can change.
- **Name, colour and symbol are three separate choices,** from lists of 12, and the name is typed (owner, 30 December). "Another name" is for whoever has only a gamepad.
- **Teammates are borrowed,** from the team that goes with the colour. Purple, sky blue, turquoise, black and pink borrow Blue's or Red's, so that no country of the tour is missing its team.
- **The word Profiles is gone from the screen.** It says Teams.

## Done when

- [x] Tests cover an old profile, two people with the same colour, and a match to its end against each of the seven (`tests/unit/own-team.test.ts`).
      For the tour they check that every country can be set up with each of the 12 colours. They do not play a whole tour
- [x] It can be made with only a gamepad, because there is a name already: both people do that in `tests/e2e/two-players.spec.ts`
- She makes a team and shows somebody (owner): in qa-1
