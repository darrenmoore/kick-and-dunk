# Adding a move

Start with the first list. It is enough whenever a rule that is there already does what you want with other numbers.

## A move with a rule that is there

1. **`content/moves/<id>.json`.** Copy the move that is most like it. Every field has to be there, `null` or 0 when it is for nothing: a saved
   game puts settings back one by one and cannot put back a missing one. The id is the file name.
2. **A line in `src/content/moves.ts`**, twice: the import and the list. Files are named there one by one because Node has no
   `import.meta.glob`. Without it the move exists nowhere, and only a test says so.
3. **Give it to somebody.** In `usual` in `content/config/tricks.json` there may be one move for each moment, so put it in the place of the one that
   has its moment now. To try it first, `?moves=<id>` in the address of the game, or `/tools/moves/?move=<id>`: the page puts it first in her list by itself.
4. **Tune it on the page.** Look at it in Slow and One step, then ask how often it works, against each keeper and with a defender who tackles.
5. **How it looks.** `clip` is any clip in `src/presentation/animation/`: [making one](../character/animation.md). Set `contact` to the share of the clip
   at which the ball is hit. `cues` names effects from [the library](../library/README.md). For more than that, an entry in
   `effects.moves` in `effects.json`; `move_looks.ts` says what may be in it, and all of it may be left out.
6. **How it sounds.** `cues.start.sound` and `cues.act.sound` are ids from `content/audio/`: [adding one](../audio/adding.md). One main sound for one
   move, or it is noise the tenth time.
7. **What it says.** `hint` is on the button, so two words. With an exclamation mark it turns yellow, for what is only there for a moment. `scored`
   comes when it goes in. For more ways to say it, a list in `words.moves` in `hud.json`.
8. **Run `npx vitest run moves animation match-sounds`.** They read the lists, so the new one is tested by itself: that its file is right, that its button starts
   it, that she can run again afterwards, and that its clips and sounds exist.

## A new rule

1. **`src/simulation/moves/<rule>.ts`**, with a line in `index.ts`. `jump_shot.ts` is the smallest, `dunk.ts` one that flies and carries the
   ball, `over.ts` one that goes on after the ball has left, and `lob.ts` one for two people.
2. A rule is a function that is called at the press. It gets a `Stage`: her, the ball, the numbers, and `take`, `send`, `throwIt` and `worked`. It gives
   back a `Plan`, in which everything may be left out. `rule.ts` describes each part. What it has to remember stays in variables of the function.
3. What happens at the hit goes in `act()`. With a `windUp` of 0 that is in the same step as the press.
4. **Call `worked()` when it came off**, or it never counts.
5. Read shared numbers with `cfg()` inside the function, from an entry of its own in `tricks.json`.
6. A test in `tests/simulation/moves.test.ts` for what it is for: `scene('<id>')` puts everybody in place, `press()` does it.

## A new moment

1. **An entry in `moments` in `moments.ts`.** Its place in the list is its importance: whatever is before it with the same button wins.
2. `fits()` is asked for every player in every step, so ask the cheap questions first. It has to ask everything the rule needs, also whether
   the landing place is on the pitch.
3. `bots` and `seeks` say what the computer's players make of it: [ai](../ai/README.md).
4. **A scene in `scenes.ts`**: where she, the ball and somebody else stand, and what is pressed before. The page, the tests and learning a move all use
   it. Without one the page says that it cannot show the move.
   With `friend: true` in the entry there is somebody of her team as well, who gives the ball back when asked. `holds` names a button that is down already as the
   moment comes, such as Shoot for a fake: a lesson holds it for her.
5. **Words in `moves` in `content/config/training.json`**, for the coach: what it is called and what she says while it is learnt. Without them it has
   no lesson. [How lessons work](../training/README.md).
6. Look at [the balance](../ai/README.md) again. A move that scores changes every level.
