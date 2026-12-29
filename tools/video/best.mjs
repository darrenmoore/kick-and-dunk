// npm run video -- best [move]   The best moments that moments.find.ts wrote down: match, step and what led up to it. Without a move, a few of each.
import { readdirSync, readFileSync } from 'node:fs';
import { MOMENTS } from './places.mjs';

/** Steps before a score that still belong to it. */
const BEFORE = 420;
const wanted = process.argv[2];
const all = readdirSync(MOMENTS).filter((file) => file.endsWith('.json')).flatMap((file) => {
  const { n, query, mine, log } = JSON.parse(readFileSync(`${MOMENTS}/${file}`, 'utf8'));
  const [arena, , kind] = [...new URLSearchParams(query).values()];
  return log.filter(({ type, who }) => (type === 'goal' || type === 'hoop') && who === mine).map((score) => {
    const led = log.filter(({ tick, who, type }) => who === mine && type === 'move' && tick <= score.tick && tick > score.tick - BEFORE);
    return { n, arena, kind, tick: score.tick, type: score.type, move: score.move ?? 'plain', led: led.map(({ move, tick }) => `${move} ${tick - score.tick}`), different: new Set(led.map(({ move }) => move)).size };
  });
});
// Dodges and tackles never score themselves, so they are looked for in what led up to it.
const rows = wanted ? all.filter(({ move, led }) => move === wanted || led.some((each) => each.startsWith(`${wanted} `))) : all;
for (const move of new Set(rows.map((row) => row.move))) {
  const these = rows.filter((row) => row.move === move).sort((a, b) => b.different - a.different);
  console.log(`\n${move}: ${these.length}`);
  for (const { n, arena, kind, tick, type, led } of these.slice(0, wanted ? 20 : 6)) console.log(`  moment ${n}, step ${tick}, ${type}, ${arena}, ${kind}: ${led.join(', ')}`);
}
