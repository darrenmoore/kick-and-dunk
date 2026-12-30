# Adding settings and saved files

For all of these, finish with `npm run typecheck` and `npx vitest run`. Together they take seconds.

`tests/unit/config-files.test.ts` runs over every preset, match type, player and arena, so new ones need no
new test. Text in a settings file is only ever `string` to TypeScript, so nothing notices a misspelt one:

- colours in a team
- words that code compares, such as `draw` and `difficulty`. Copy the spelling from another entry. Code that
  compares one treats an unknown word as an error, as `matchFor()` in `src/simulation/match_type.ts` does, so it
  shows only when somebody plays.

## A setting

1. Search `content/config/` for one that already says it. Two settings for one thing drift apart. For
   example, how long each animation lasts is in `animation.json`.
2. Put it in the file it belongs to, in the group it is used with. If no group fits, make a new one there; a
   new file is for a new subject. Write the unit in the name if it is not obvious, like `shotChargeSeconds`.
3. If a tool has a slider for it, the range is a `{ min, max, step }` under that file's `limits`. For a slider in the
   game itself, see [../engine/adding.md](../engine/adding.md#a-tuning-slider).
4. If a page uses it, change the value and look: the page reloads by itself. If none does yet, test the
   function that reads it: `setCfg()` one value, check, `setCfg()` another, check again. That also proves it
   is read live. Put `resetCfg` in `afterEach`.

## A settings file

1. Create `content/config/<name>.json`, holding an object.
2. In `src/content/config.ts`, import it and add it to the `createConfigStore({ … })` list. The name there
   is the first part of every path.
3. If its entries are picked by an id, add `<thing>Ids()` and `<thing>(id)` to `src/content/lookup.ts`,
   using `pick`.
4. If a wrong entry could pass the typecheck and still break the game, add a check to
   `tests/unit/config-files.test.ts`, as the presets and match types have.

## A team

1. Add an entry to `content/config/teams.json` with a label, a `badge`
   ([a file in `src/presentation/badges/`](../library/adding.md)), a `star` and both kits, `player` and `keeper`, with the
   same parts as the others. The key is the id saved in each player's file. `glow` may be left out: it is the light round the end
   that they defend and behind their score. Without it that end keeps the arena's colour. A dark or white shirt needs one.
   `end` is for a team without a `glow`: which of the arena's two lights is theirs, `left` (blue) or `right` (pink). `endOf()` in `lookup.ts`.
2. Put it after the existing teams. The order is the order in menus, and the arena tool sends out the first
   two, so a later team does not show there.
3. In the character tool, pick the team and check both kits: the number must stand out from the shirt. The colour of `player.shirt`
   is also the team's colour everywhere else: the mark under their feet, words, sparks, badge.
   - Hers is blue, and theirs must differ from it for somebody who sees red and green alike too. **Pink and purple look blue to them.**
     Orange, white, dark red, dark green and gold are taken and work. Much lighter or much darker than blue is the surest way.
   - Look at `/?play&mute&seed=4&against=<team>&arena=<arena>` in all the arenas, also through a filter that mixes up red and green
     (`Rendering`, "Emulate vision deficiencies" in the browser's tools).
   - `looksLike` names the teams that nobody could tell it from. They never meet, whichever of the two says so, as USA's dark red and
     Red's red. Usually it is an empty list.
4. The `star` is the id of one of its players, who is not a keeper. Until she says who she is, she is the star of
   her team, against the star of the other, and those two are at the front of the title (`src/game/menus/title_cast.ts`).
5. Make it four players and a keeper, each with another number. `tests/unit/setup.test.ts` checks that, the star and the badge.
   Make them different in size, hair and what they wear: from the game's camera nobody sees a face.

## A match type

An entry in `match-types.json`: [../match/adding.md](../match/adding.md#a-match-type).

## A controls preset

1. Add an entry in `content/config/controls.json`, with a label a child can read that says which keys they are:
   - under `keyboard` for somebody who has a whole keyboard, or `gamepad` for a gamepad. Everybody can pick from these;
   - under `sharedKeyboard` for one of **two people at one keyboard**, with `side` as well: `left` or `right`. All of its keys have to be on that half
     (`sideOf()` in `names.ts`), because the half that somebody presses first is theirs. The first of each side is the usual one. A second one for a side shows
     as a choice on the Controls page of Settings by itself.
2. Bind every action in `actions`, with no key used twice. The test checks both.
3. Keys are browser `code` names (`KeyZ`, `ArrowUp`), which mean a place on the keyboard, not a letter.
   Gamepad numbers are the browser's standard layout. Each needs a name to show in
   `src/game/input/names.ts`; a test checks. A name with a `/` is the PlayStation one and then the Xbox one, and she
   sees only hers. The pictures on the four round buttons are in `key_caps.ts`. Show a key or button with its `capFor()`.
4. A new action goes in `actions` and in every preset. Change buttons in Settings shows it by itself. For it to do
   something, follow "Another button" in [../engine/adding.md](../engine/adding.md#another-button).

Pick keys for half a keyboard so that hands do not cross, and so that few are held at once: a direction, `run` and one more. No Shift: pressing it five times
opens a window of Windows. Many keyboards miss keys when several are held, and Change buttons shows it: hold them all, and count what lights up at the bottom.

`menuButtons` is what a gamepad does in menus. Players cannot change it, so they can always get back out.

## A field on an existing kind

1. Add it to the type **and** to the object the parser returns, in `src/content/<thing>.ts`.
2. Either add it to every file in `content/<kind>/` and `tests/fixtures/content/<kind>/`, or have the
   parser fill in the usual value when it is missing, as `parseItem` in `arena.ts` does. For players, also
   add it to `new` in `characters.json`. Leave `old-park.json` in the fixtures alone: it is broken on purpose.
3. Run `npx vitest run`, then the browser test of the tool, because only browser tests read the fixtures. Then open the
   tool: nothing should be listed as not opening.

## A new kind of saved file

`character.ts`, `character_files.ts` and `character.test.ts` are the example to follow. Do steps 4 and 6
when it gets a tool; the rest works without one.

1. **Allow it.** The kind must be in `ContentKind` in `src/content/client.ts` and in `KINDS` in
   `server/content.ts`. Some that nothing uses yet are there already. No test compares the two lists: a
   kind missing from `KINDS` passes everything, then its tool says the server is not running.
2. **Describe and check it.** First its limits, in a settings file named after the kind, with a `default` id
   if the game has to start with one. Then `src/content/<thing>.ts`: an interface with `version`, `id` and
   `name`, a parser built on `checksFor`, and an id maker built on `freeId`.
   - `within` refuses a number outside the limits. To pull it into range instead, as `size` in
     `character.ts` does, is kinder when the limits may change later.
   - `list` accepts an empty list and `within` accepts fractions. Check for those yourself with `fail`.
3. **Bundle it.** `src/content/<thing>_files.ts`: an `import.meta.glob` and `parseFiles`. The folder may
   still be empty.
4. **Edit it.** Give the tool a `FileKind`, as in `tools/character/players.ts`. The shared loading and
   saving then works for it. See [tools](../tools/README.md).
5. **Test it.** Add the folder to "saved files" in `tests/unit/config-files.test.ts`. In a test of its own:
   every field survives the parser, each kind of bad value is refused by name, and the default exists. The
   server needs no new test, because its routes are the same for every kind. For the tool's browser test,
   put an example in `tests/fixtures/content/<kind>/`.
6. Save one in the tool, find it in `content/<kind>/`, then reload the tool and see it come back.
