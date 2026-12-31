// Looks for whole stretches of play that tell a small story: npm run video -- search <scene> [seconds]
// It plays the start of thousands of matches. Each scene says which matches, how long, and how good what happened is.
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { planGame } from '../../src/game/setup.ts';
import type { Command, MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { createOwner } from '../../tests/simulation/owner.ts';
import { scenes, type Found, type Happened } from './scenes.ts';
import { showman } from './showman.ts';

const part = Number(process.env.PART ?? 0), parts = Number(process.env.PARTS ?? 1), until = Date.now() + Number(process.env.SECONDS ?? 60) * 1000;
const KEEP = 6;

it('looks for a scene', () => {
  const scene = scenes[process.env.SCENE ?? ''];
  if (!scene) throw new Error(`Which scene? ${Object.keys(scenes).join(', ')}`);
  const best: { score: number; found: Found; file: string; text: string }[] = [];
  let tried = 0;
  for (let n = part; Date.now() < until; n += parts, tried++) {
    const query = `${scene.match}&player=flash&assist=0&style=none&seed=${20_000 + n}`;
    const plan = planGame('match', new URLSearchParams(query));
    const { match, others, recipe } = plan.start();
    const hands = plan.people.map((id, i) => {
      const own = createOwner(recipe.setup, id, 900 + n * 2 + i, 'in the green');
      return showman(own, id, 77 + n * 2 + i, scene.forGold);
    });
    const presses: Record<string, [number, Command][]> = Object.fromEntries(plan.people.map((id) => [id, []]));
    const was: Record<string, string> = {};
    const log: Happened[] = [];
    let holder: string | null = null;
    while (match.state.clock?.phase !== 'over' && match.state.tick < scene.seconds * 60) {
      const { tick } = match.state;
      const commands: Record<string, Command> = {};
      plan.people.forEach((id, i) => {
        const command = hands[i]!(match.state);
        commands[id] = command;
        const now = JSON.stringify(command);
        if (now !== was[id]) presses[id]!.push([tick, command]);
        was[id] = now;
      });
      const events: readonly MatchEvent[] = match.step({ ...others(match.state), ...commands });
      const [ball] = (match.state as MatchState).balls;
      for (const e of events) log.push({ ...e, tick, x: ball?.position.x ?? 0 });
      if (ball && ball.holder !== holder) {
        holder = ball.holder;
        const who = match.state.players.find(({ id }) => id === holder);
        log.push({ type: 'has', player: holder, team: who?.team, role: who?.role, tick, x: ball.position.x });
      }
    }
    const found = scene.judge(log, { me: plan.people[0]!, other: plan.people[1] });
    if (!found) continue;
    const id = `${process.env.SCENE}-${n}`;
    const scores = log.filter(({ type }) => type === 'goal' || type === 'hoop').map(({ tick, type, team, points }) => ({ tick, type, team, points }));
    best.push({ score: found.score, found, file: id, text: JSON.stringify({ query, score: found.score, from: found.from, then: found.then, to: found.to, story: found.story, log: scores, presses }) });
    best.sort((a, b) => b.score - a.score);
    best.length = Math.min(best.length, KEEP);
  }
  mkdirSync('moments', { recursive: true });
  for (const { file, text } of best) writeFileSync(`moments/${file}.json`, text);
  // Vitest keeps quiet about what a test that passes says.
  writeFileSync(`moments/tried${part}.txt`, String(tried));
});
