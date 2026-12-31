import { afterEach, describe, expect, it } from 'vitest';
import { savedArenas } from '../../src/content/arena_files.ts';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { type Circumstances, createAttempt, type Defender, tryOften } from '../../src/game/training/attempt.ts';

const [arena] = savedArenas();
if (!arena) throw new Error('No arena');
const cast = { her: { id: 'ann', team: 'blue' }, them: { id: 'bo', team: 'red' }, keeper: { id: 'lee', team: 'red' }, mate: { id: 'joe', team: 'blue' } };
const like = (defender: Defender, keeper?: Circumstances['keeper']): Circumstances => ({ arena, cast, defender, keeper, seed: 1 });
const STEPS = 60;

afterEach(resetCfg);

describe('one press on the page does a move', () => {
  it.each(cfg('tricks.usual').flatMap((id) => (['stands', 'walks', 'tackles'] as const).map((defender) => [id, defender] as const)))('%s while the other %s', (id, defender) => {
    const attempt = createAttempt(id, like(defender, 'easy'));
    for (let i = 0; i < STEPS && !attempt.hasStarted; i++) attempt.step();
    expect(attempt.hasStarted).toBe(true);
  });
});

it('waits for her when it is her turn', () => {
  const attempt = createAttempt('slam-dunk', like('stands'), { byHand: true });
  for (let i = 0; i < STEPS; i++) attempt.step();
  expect(attempt).toMatchObject({ isReady: true, isOffered: true, hasStarted: false });
  attempt.step({ move: { x: 0, z: 0 }, pass: false, shoot: true, special: false, run: false });
  expect(attempt.hasStarted).toBe(true);
});

it('counts how often it works, with the numbers as they are now', () => {
  const count = () => [...tryOften('slam-dunk', like('nobody'), 10)].at(-1);
  expect(count()).toEqual({ tried: 10, cameOff: 10 });
  setCfg('moves.slam-dunk.numbers.reach', 0.1);
  expect(count()?.tried).toBe(0);
});
