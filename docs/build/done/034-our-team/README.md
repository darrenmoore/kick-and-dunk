# 034 Our team

> **Built, and closed on 29 December.** What is not ticked here is a check, and is ticked in [qa-1](../../active/qa-1/README.md) instead.

She chooses which team is hers, in Arcade and in the Campaign. Until now it is always Blue.

**At the end:** she picks Brazil, sees them on the title, plays a match as Luna, and takes them round the world.

It comes after 033, whose screen has room for one more card. Read first: `docs/game/match/arcade.md`, `docs/game/campaign/`, and
`src/game/arcade/choice.ts`.

## How it goes

- **One team, everywhere.** The one she picks is hers in Arcade, in the Campaign, in Practice and on the title, as who she is already is.
- **Arcade:** a new card, Our team, above You. It opens all seven, each with its badge, colours and name. You then shows the four players of that team
  who can be steered, its star first.
- **Campaign:** the same choice from the map, by a button with her badge on it. The first time, it asks before the map: "Which team is yours?", with
  Blue chosen already. She can change it whenever she likes, and keeps every stamp and move.
- Every team already has four players and a keeper, enough for five a side.

## When her team is one of the countries

If she is Japan, nobody is at home in Japan. **Blue plays there instead:** same place, same kind of match, same style, same move to learn, with Flash
as the captain. The same goes for the Sunset team and the final.

It is one rule, for whoever cannot meet: `rivalsOf()` says who can. Red needs it too. Red and the USA look alike, so they never play each other,
and Blue stands in at the USA.

`planGame()` already falls back to the first team that can be played, which is Blue. But `homeSide()` does not know that, so the USA would say
hello and Blue would then walk onto the pitch. Work out who is at home in one place, and let the hello, the match, the ending and the map all ask there.

## What assumes that she is Blue

| Where | What |
|---|---|
| `herTeam()` in `arcade/choice.ts` | The first team in the list |
| `campaign/map_screen.ts`, `campaign/passport.ts` | `teamIds()[0]` for the plane and the crest, each on its own |
| `choices()` and `repaired()` | Who she can be, and against whom, is worked out once. Both now depend on her team |
| `inTheirColors()` in `setup.ts` | Red and Blue have no `glow`. Red at the left would defend a blue end, and Blue at the right a pink one |
| `rivalsOf()` | Only pairs with Blue or Red at the left were ever looked at. Two others may look too much alike |
| `withGuests()` in `campaign/match_plan.ts` | Fills the crowd of the final with the teams she met. Her own players must not be there twice |
| Saved choices | No team in them. They count as the team of the player who was saved, and otherwise as Blue |
| How to Play | Its drawings are blue. That is fine: they explain the game, not her team |

## Where we are

29 December: built. How it works is in `docs/game/match/arcade.md`, under "Her team".

- **Thailand and Sunset no longer meet.** Orange and yellow were hard to tell apart, above all on the beach. So with Thailand hers, Blue plays the final.
- The keeper of Red is yellow, like the players of Sunset. Those two do still meet: look at it on the TV.
- "With Blue as before" was checked for the teams, the arena and its colours, not by comparing whole matches with an older version.

## Steps

- [x] `team` in `Choice`: kept, repaired, and one function that everything asks for her team
- [x] When she changes team, she becomes its star. If the other side can no longer be met, it becomes the first that can
- [x] The end she defends is lit in her team's colour, for every team
- [x] Look at every pair that can meet, on a light floor and on a dark one. Add to `looksLike` where two are hard to tell apart, keepers too
- [x] The card in Arcade. Surprise me leaves it alone: only she decides who she is
- [x] The choice in the Campaign, with the plane, crest and passport in her team's colours
- [x] Who is at home, in one place, with Blue standing in. A line or two for Flash as captain
- [x] The ending, the parties and the title with each team
- [x] `docs/game/match/arcade.md`, `docs/game/campaign/` and `docs/game/content/`: whose team it is, and what a new team needs

## Left out

Making a team of her own, with a name, badge and colours. Dressing her own player. Two people with a team each (100).

## Decisions

- **No team is better.** Each has its own look and players. How well the other side plays comes from the difficulty and the country, never from her choice.
- Nothing is locked. All seven are there from the start.
- Code never asks for a particular team. Blue stands in because it is first in the list.

## Done when

- [x] Tests cover: an old saved choice, changing team, and that whoever says hello is who she plays, for every team in every country
- [x] A fast match finishes for every pair that can meet, and the whole tour can be won with each of the seven
- [x] With Blue chosen, matches come out exactly as before
- [x] The choice works with only the keys and with only a gamepad, and is still there after a reload
- [ ] It is always plain who is on her team, in every pair (owner)
- [ ] She has picked a team and can say why (owner)
