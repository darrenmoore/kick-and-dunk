// Shoots at the computer's keeper from all over the pitch without a screen, and prints how often it goes in. Started with tsx:
//   npx tsx scripts/shots.mjs [easy|medium|hard] [tries, 16] [--standing] [--tricks] [--again] [--defender] [--places=few] [--arena=sunset-city]
//     [--seed=1]
// It takes about a minute, so run each level by itself, side by side. She comes running and holds the arrow all the time, as children do.
// --standing stands still to take aim. --tricks plays the known ways to beat a keeper (tests/simulation/tricks.ts), and --again the same shot
// again and again in one match, to see what the keeper remembers. --defender puts one more of them in front of her.
import { readFileSync } from 'node:fs';
import { parseArena } from '../src/content/arena.ts';
import { cfg } from '../src/content/config.ts';
import { createRandom } from '../src/core/random.ts';
import { duel, rest, STICKS, tryShot } from '../tests/simulation/shooting.ts';
import { TRICKS, tryTrick } from '../tests/simulation/tricks.ts';

const words = process.argv.slice(2).filter((word) => !word.startsWith('--'));
const option = (name, usual) => process.argv.find((word) => word.startsWith(`--${name}=`))?.split('=')[1] ?? usual;
const has = (name) => process.argv.includes(`--${name}`);
const level = words[0] ?? 'easy';
const tries = Math.ceil(Number(words[1] ?? 16) / 2) * 2;
const [running, defender] = [!has('standing'), has('defender')];
const firstSeed = Number(option('seed', 1)) * 1000;
const arena = parseArena(JSON.parse(readFileSync(`content/arenas/${option('arena', cfg('arenas.default'))}.json`, 'utf8')));

const full = cfg('game.ball.shotChargeSeconds');
/** The middle of the bright stripe, or where it was meant to be before there was one. */
const best = (() => { try { return cfg('game.shot.best.at'); } catch { return 0.75; } })();
const HELD = { tap: 0.05, quarter: 0.25 * full, best: best * full, full: full + 0.02, 'too long': full + 0.7 };
const PLACES = option('places', 'all') === 'few'
  ? [3, 5.5].flatMap((out) => [-3.6, -1.8, 0, 1.8, 3.6].map((z) => ({ out, z })))
  : [2, 3.5, 5, 7].flatMap((out) => [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6].map((z) => ({ out, z })));
const LIMIT = { easy: 0.9, medium: 0.7, hard: 0.5 }[level] ?? 1;

const percent = (share) => `${Math.round(100 * share)}%`;
const row = (name, cells) => console.log(`  ${name.padEnd(26)}${cells.map((cell) => String(cell).padStart(9)).join('')}`);
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
const shoot = (what, seed) => tryShot(duel(arena, level, seed, defender), { ...what, running });
const goes = (what, seed) => Number(shoot(what, seed).ending === 'goal');

function again() {
  console.log(`\n${level}: the same shot, again and again in one match. How often it goes in the 1st, 2nd, 3rd... time`);
  const shots = 10;
  row('', Array.from({ length: shots }, (_, i) => i + 1));
  const same = {
    'the corner, best': { out: 4, z: 3.6, stick: 'up', held: HELD.best },
    'the corner, full': { out: 4, z: 3.6, stick: 'up', held: HELD.full },
    'in front, up-right, best': { out: 5, z: 0, stick: 'up-right', held: HELD.best },
    'the top, right, full': { out: 5, z: -2.4, stick: 'right', held: HELD.full },
  };
  for (const [name, what] of Object.entries(same)) {
    const went = Array.from({ length: tries * 3 }, (_, i) => {
      const match = duel(arena, level, firstSeed + i * 13);
      return Array.from({ length: shots }, () => {
        const { ending } = tryShot(match, what);
        rest(match);
        return Number(ending === 'goal');
      });
    });
    row(name, Array.from({ length: shots }, (_, i) => percent(mean(went.map((each) => each[i])))));
  }
}

/** Points for each go at it and not only how often it goes in: a throw from far counts for three. */
function tricks() {
  console.log(`\n${level}: known tricks, ${tries * 6} tries of each. Goes in, points a time, with a defender too, and in one match the 1st, 2nd to 4th and 8th to 10th time`);
  row('', ['in', 'points', 'in, def', 'pts, def', '1st', '2nd-4th', '8th-10th']);
  for (const name of Object.keys(TRICKS)) {
    const points = (guarded) => Array.from({ length: tries * 6 }, (_, i) => tryTrick(duel(arena, level, firstSeed + i * 13, guarded), name, createRandom(i + 1)).points);
    const [alone, guarded] = [points(false), points(true)];
    const inARow = Array.from({ length: tries * 2 }, (_, i) => {
      const [match, random] = [duel(arena, level, firstSeed + 70_000 + i * 13), createRandom(i + 1)];
      return Array.from({ length: 10 }, () => {
        const { points } = tryTrick(match, name, random);
        rest(match);
        return points;
      });
    });
    const often = (list) => percent(mean(list.map((each) => Number(each > 0))));
    const some = (from, to) => often(inARow.flatMap((each) => each.slice(from, to)));
    row(name, [often(alone), mean(alone).toFixed(2), often(guarded), mean(guarded).toFixed(2), some(0, 1), some(1, 4), some(7, 10)]);
  }
}

function table() {
  const started = performance.now();
  const endings = Object.keys(HELD).map(() => ({}));
  const mistakes = {};
  // By place, then by how long it was held, then by stick: one 0 or 1 for each try.
  const went = PLACES.map((place, p) => Object.values(HELD).map((held, hold) => Object.keys(STICKS).map((stick, s) =>
    Array.from({ length: tries }, (_, i) => {
      const { ending, events } = shoot({ ...place, stick, held }, firstSeed + i * 13 + ((p * 5 + hold) * 5 + s) * 1009);
      endings[hold][ending] = (endings[hold][ending] ?? 0) + 1;
      for (const event of events) if (event.type === 'fooled') mistakes[event.how] = (mistakes[event.how] ?? 0) + 1;
      return Number(ending === 'goal');
    }))));
  const half = tries / 2;
  // Chosen by one half of the tries and counted in the other, or luck alone would make the best of five look better than it is.
  const bestOf = (sticks) => mean([0, 1].map((side) => {
    const part = (list, which) => mean(list.slice(which * half, (which + 1) * half));
    const chosen = sticks.reduce((so, list) => (part(list, side) > part(so, side) ? list : so));
    return part(chosen, 1 - side);
  }));
  const holds = Object.keys(HELD);
  const how = `${running ? 'coming running, the arrow held' : 'standing still'}, ${defender ? 'the keeper and a defender' : 'only the keeper'}`;
  console.log(`\n${level}: ${how}, ${PLACES.length} places, ${tries} tries of each, ${((performance.now() - started) / 1000).toFixed(0)} s`);
  row('how long it was held', holds);
  row('best stick', holds.map((_, i) => percent(mean(went.map((place) => bestOf(place[i]))))));
  row('any stick', holds.map((_, i) => percent(mean(went.flatMap((place) => place[i].flat())))));
  const inFront = PLACES.flatMap(({ z }, i) => (z === 0 ? [went[i]] : []));
  row('in front, straight', holds.map((_, i) => percent(mean(inFront.flatMap((place) => place[i][Object.keys(STICKS).indexOf('right')])))));
  row('in front, best stick', holds.map((_, i) => percent(mean(inFront.map((place) => bestOf(place[i]))))));

  console.log('\n  By place, the best stick. Down: metres from the goal line. Across: from the top of the screen to the bottom');
  const across = [...new Set(PLACES.map(({ z }) => z))];
  for (const hold of ['tap', 'best', 'full']) {
    row(hold, across);
    for (const out of new Set(PLACES.map((place) => place.out))) {
      row(`  ${out} m`, across.map((z) => percent(bestOf(went[PLACES.findIndex((place) => place.out === out && place.z === z)][holds.indexOf(hold)]))));
    }
  }

  // The ones that look too sure, tried again with other luck, so that only real ones are named.
  const ways = PLACES.flatMap((place, p) => holds.flatMap((hold, h) => Object.keys(STICKS).map((stick, s) => ({ place, hold, stick, share: mean(went[p][h][s]) }))));
  const surest = ways.sort((one, two) => two.share - one.share).slice(0, 12)
    .map((way) => ({ ...way, share: mean(Array.from({ length: 60 }, (_, i) => goes({ ...way.place, stick: way.stick, held: HELD[way.hold] }, firstSeed + 500_000 + i * 17))) }))
    .sort((one, two) => two.share - one.share);
  console.log(`\n  The surest ways, 60 more tries of each. Nothing should be far over ${percent(LIMIT)}, but for very close in`);
  for (const { place, hold, stick, share } of surest.slice(0, 8)) row(percent(share), [`${place.out} m from the line, z ${place.z}, ${stick}, ${hold}`]);
  const never = ways.filter(({ share }) => share === 1).length;
  console.log(`  Ways that never missed in the first ${tries}: ${never} of ${ways.length}`);

  const corner = [3, 4, 5.5].map((out) => ({ out, z: 3.6, stick: 'up' }));
  console.log('\n  The owner\'s corner: bottom right, straight up');
  row('', holds);
  for (const place of corner) row(`  ${place.out} m from the line`, Object.values(HELD).map((held) => percent(mean(Array.from({ length: 40 }, (_, i) => goes({ ...place, held }, firstSeed + 900_000 + i * 11))))));

  console.log('\n  How they end, with any stick');
  row('', holds);
  for (const ending of ['goal', 'saved', 'frame', 'missed', 'lost']) row(`  ${ending}`, holds.map((_, i) => percent((endings[i][ending] ?? 0) / (PLACES.length * 5 * tries))));
  const all = PLACES.length * holds.length * 5 * tries;
  console.log(`  Goals because of a silly mistake: ${Object.entries(mistakes).map(([name, count]) => `${name} ${percent(count / all)}`).join(', ') || 'none'} of all shots`);
}

if (has('again')) again();
else if (has('tricks')) tricks();
else table();
