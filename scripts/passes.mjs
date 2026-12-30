// Tells what became of the passes to each person in matches that somebody played, from temp/games/:
//   node scripts/passes.mjs 28 29     those games
// A saved game does not say who a pass was for. So this counts every pass by somebody else of their side: two a side, that is the keeper, who
// can only mean them. With more people on a side, many were for somebody else.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { register } from 'tsx/esm/api';

register();
const { isSavedGame } = await import('../src/game/saved/saved_game.ts');
const { createPlayback } = await import('../src/game/saved/playback.ts');

const folder = resolve(import.meta.dirname, '..', process.env.GAMES_DIR ?? 'temp/games');
const numbers = process.argv.slice(2);
if (!numbers.length) {
  console.error('Which games? For example: node scripts/passes.mjs 28 29');
  process.exit(1);
}
/** After this long nobody is still waiting for it. */
const LONGEST_STEPS = 600;

const share = (some, all) => `${some.length} of ${all.length} (${Math.round((100 * some.length) / all.length)}%)`;
const middle = (all) => all.toSorted((one, two) => one - two)[Math.floor(all.length / 2)] ?? 0;

for (const number of numbers) {
  let game;
  try {
    game = JSON.parse(readFileSync(resolve(folder, `game-${number}.json`), 'utf8'));
  } catch {
    game = undefined;
  }
  if (!isSavedGame(game)) {
    console.log(`Game ${number} cannot be read.\n`);
    continue;
  }
  const play = createPlayback(game);
  const players = play.stateAt(play.first).players;
  const teamOf = (id) => players.find((each) => each.id === id)?.team;
  const nameOf = (id) => game.start.cast.find((each) => each.id === id)?.name ?? id;
  console.log(`Game ${number}, ${players.length / 2} a side`);
  for (const person of game.start.recipe.people) {
    const passes = play.events.filter((event) => (event.type === 'pass' || event.type === 'throw') && !event.move && event.player !== person && teamOf(event.player) === teamOf(person));
    const ends = passes.map((event) => {
      for (let step = event.step + 6; step < Math.min(play.last, event.step + LONGEST_STEPS); step += 6) {
        const holder = play.stateAt(step).balls.find(({ id }) => id === event.ball)?.holder;
        if (holder) return { holder, seconds: (step - event.step) / 60 };
      }
      return { holder: undefined, seconds: 0 };
    });
    if (!passes.length) {
      console.log(`  ${nameOf(person)}: nobody passed to them`);
      continue;
    }
    const got = ends.filter(({ holder }) => holder === person);
    const lost = ends.filter(({ holder }) => holder && teamOf(holder) !== teamOf(person));
    const seconds = got.map((each) => each.seconds);
    console.log(`  ${nameOf(person)}: got ${share(got, ends)}, the other side ${share(lost, ends)}. It took ${middle(seconds).toFixed(1)} s in the middle, ${Math.max(0, ...seconds).toFixed(1)} s at most`);
  }
  console.log();
}
