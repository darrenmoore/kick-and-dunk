// Shows what quiet help does, over many matches without a screen. Started with tsx:
//   npx tsx scripts/assist.mjs [easy|medium|hard] [how many, 60] [--as=clumsy|owner|green] [--style=japan] [--seed=1] [--only=lost|row]
// First the same matches after 0, 1, 2, 3 and 5 lost ones. Then somebody who plays ten matches in a row and is remembered, as in the game.
import { readFileSync } from 'node:fs';
import { parseArena } from '../src/content/arena.ts';
import { cfg } from '../src/content/config.ts';
import { afterMatch, helpAtStart, quickStyle } from '../src/game/assist/between.ts';
import { personIn, playMatch, setUp } from '../tests/simulation/bots.ts';

const words = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const option = (name, usual) => process.argv.find((word) => word.startsWith(`--${name}=`))?.split('=')[1] ?? usual;
const difficulty = words[0] ?? 'medium';
const count = Number(words[1] ?? 60);
const who = { clumsy: 'clumsy', owner: 'owner', green: 'owner in the green' }[option('as', 'clumsy')];
const firstSeed = Number(option('seed', 1)) * 1000;
const arena = parseArena(JSON.parse(readFileSync(`content/arenas/${option('arena', cfg('arenas.default'))}.json`, 'utf8')));

const NOTHING = { help: 0, sharper: 0, easyWins: 0 };
const LOST = { score: { blue: 0, red: 5 }, clock: { phase: 'over', winner: 'red' } };

/** One match with what is remembered, in one of the quick styles by luck. `last` is the state it ended in. */
function play(seed, kept, last) {
  const setup = setUp(arena, seed);
  const assist = kept && helpAtStart(kept, [personIn(setup)], setup.players);
  const style = option('style') ?? quickStyle(seed, last?.style);
  let end;
  const { winner, score } = playMatch(setup, { difficulty, style, assist }, who, (state) => void (end = state));
  return { won: winner === 'blue', score, end, style, help: Object.values(end.help)[0] ?? 0, sharper: end.sharper };
}
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
const line = (name, games) => console.log(`  ${name.padEnd(26)} won ${String(Math.round(100 * mean(games.map(({ won }) => Number(won))))).padStart(3)}%   `
  + `${mean(games.map(({ score }) => score.blue)).toFixed(1).padStart(4)} to ${mean(games.map(({ score }) => score.red)).toFixed(1).padStart(4)}   `
  + `at the end help ${mean(games.map(({ help }) => help)).toFixed(2)}, others sharper ${mean(games.map(({ sharper }) => sharper)).toFixed(2)}`);

console.log(`\n${difficulty}, ${who}, ${count} matches each, the same luck`);
const seeds = Array.from({ length: count }, (_, i) => firstSeed + i * 31);
if (option('only') !== 'row') {
  line('without any help', seeds.map((seed) => play(seed)));
  let kept = NOTHING;
  for (let lost = 0; lost <= 5; lost++) {
    if (lost !== 4) line(`after ${lost} lost (starts ${kept.help.toFixed(2)})`, seeds.map((seed) => play(seed, kept)));
    kept = afterMatch(kept, 'blue', LOST);
  }
}

if (option('only') === 'lost') process.exit();
console.log(`\nTen matches in a row, ${Math.ceil(count / 4)} times`);
const rows = Array.from({ length: 10 }, () => []);
for (let i = 0; i < count / 4; i++) {
  let known = NOTHING;
  let last;
  for (const row of rows) {
    last = play(firstSeed + 500_000 + i * 977 + rows.indexOf(row) * 31, known, last);
    row.push({ ...last, start: known });
    known = afterMatch(known, 'blue', last.end);
  }
}
rows.forEach((row, i) => line(`match ${i + 1} (starts ${mean(row.map(({ start }) => start.help)).toFixed(2)}, ${mean(row.map(({ start }) => start.sharper)).toFixed(2)})`, row));
