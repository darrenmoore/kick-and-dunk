// Plays many matches as somebody who knows every move, and writes down the best moments: npm run video -- find
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { planGame } from '../../src/game/setup.ts';
import type { Command } from '../../src/simulation/types.ts';
import { createOwner } from '../../tests/simulation/owner.ts';
import { showman } from './showman.ts';

const PLACES: [string, string][] = [['street-court', 'red'], ['river-lanterns', 'thailand'], ['blossom-hill', 'japan'], ['skyline-court', 'usa'], ['carnival-bay', 'brazil'], ['sunset-city', 'sunset']];
const part = Number(process.env.PART ?? 0), parts = Number(process.env.PARTS ?? 1), until = Date.now() + Number(process.env.SECONDS ?? 75) * 1000;

it('finds moments', () => {
  const found: unknown[] = [];
  for (let n = part; Date.now() < until; n += parts) {
    const [arena, against] = PLACES[n % PLACES.length]!;
    const kind = ['quick', 'first-to-five', 'goal-party', 'hoop-party', 'four-a-side'][Math.floor(n / 6) % 5]!;
    const query = `arena=${arena}&against=${against}&match=${kind}&difficulty=medium&assist=0&seed=${5000 + n}`;
    const plan = planGame('match', new URLSearchParams(query));
    const { match, others, recipe } = plan.start();
    const hands = showman(createOwner(recipe.setup, plan.mine, 900 + n, 'in the green'), plan.mine, 77 + n);
    const log: Record<string, unknown>[] = [];
    const commands: Command[] = [];
    while (match.state.clock?.phase !== 'over' && match.state.tick < 60 * 260) {
      const command = hands(match.state);
      commands.push(command);
      const tick = match.state.tick;
      for (const e of match.step({ ...others(match.state), [plan.mine]: command })) {
        const who = 'player' in e ? e.player : undefined;
        if (e.type === 'goal' || e.type === 'hoop' || e.type === 'trick' || e.type === 'save' || (e.type === 'move' && e.stage === 'start') || e.type === 'over' || e.type === 'near-miss' || e.type === 'fooled' || e.type === 'hype-full') {
          log.push({ tick, type: e.type, who, move: 'move' in e ? e.move : undefined, team: 'team' in e ? e.team : undefined, points: 'points' in e ? e.points : undefined, count: 'count' in e ? e.count : undefined, x: 'at' in e ? +e.at.x.toFixed(1) : undefined });
        }
      }
    }
    // Written shortly: only when it changes.
    const presses: unknown[] = [];
    let was = '';
    commands.forEach((c, i) => { const now = JSON.stringify(c); if (now !== was) presses.push([i, c]); was = now; });
    writeFileSync(`moments/${n}.json`, JSON.stringify({ n, query, mine: plan.mine, score: match.state.score, ticks: match.state.tick, log, presses }));
    found.push(n);
  }
  writeFileSync(`moments/part${part}.txt`, `${found.length} matches; full at ${cfg('tricks.combo.fullAt')}`);
});
