import { describe, expect, it } from 'vitest';
import { bestMate, isWayClear, secondsTo } from '../../src/simulation/ai/team.ts';
import type { SeenPlayer } from '../../src/simulation/ai/sight.ts';

const at = (id: string, x: number, z: number, role: 'player' | 'keeper' = 'player'): SeenPlayer =>
  ({ id, team: '', role, position: { x, y: 0, z }, velocity: { x: 0, y: 0, z: 0 }, facing: 0, charge: 0, move: null });
const HERE = { x: 0, z: 0 };

describe('who to pass to', () => {
  const pass = (mates: SeenPlayer[], foes: SeenPlayer[], prefers: string[] = []) => bestMate({ from: HERE, mates, foes, direction: 1, prefers })?.id;

  it('is nobody whom an opponent covers or stands in front of', () => {
    expect(pass([at('a', 6, 0)], [])).toBe('a');
    expect(pass([at('a', 6, 0)], [at('x', 3, 0.3)])).toBeUndefined();
    expect(pass([at('a', 6, 0)], [at('x', 6.8, 0)])).toBeUndefined();
    expect(pass([at('a', 6, 0)], [at('x', 0.7, 0.2)])).toBeUndefined();
  });

  it('is the one further up the pitch when both are free, whichever way that is', () => {
    const mates = [at('back', -2, 3), at('front', 6, 3)];
    expect(pass(mates, [])).toBe('front');
    expect(bestMate({ from: HERE, mates: [at('back', 2, 3), at('front', -6, 3)], foes: [], direction: -1 })?.id).toBe('front');
  });

  it('is rather a person, but not one who is covered, and never the keeper', () => {
    const mates = [at('bot', 6, 3), at('person', 5, -3)];
    expect(pass(mates, [], ['person'])).toBe('person');
    expect(pass(mates, [at('x', 5, -3.8)], ['person'])).toBe('bot');
    expect(pass([at('keeper', 5, 0, 'keeper')], [])).toBeUndefined();
  });
});

it('a way is only as clear as the time somebody has to step into it', () => {
  // Three metres to the side: too far for a short pass, and near enough for a long one.
  expect(isWayClear(HERE, { x: 4, z: 0 }, [{ x: 4, z: 3 }])).toBe(true);
  expect(isWayClear(HERE, { x: 12, z: 0 }, [{ x: 10, z: 3 }])).toBe(false);
  expect(isWayClear(HERE, { x: 12, z: 0 }, [{ x: -1, z: 0 }])).toBe(true);
});

it('a rolling ball is sooner with whoever it rolls to than with whoever has just played it', () => {
  const ball = { position: { x: 0, y: 0.2, z: 0 }, velocity: { x: 12, y: 0, z: 0 }, held: 'free' as const, holder: null, live: true };
  expect(secondsTo(ball, { x: 7, z: 0 })).toBeLessThan(secondsTo(ball, { x: -1.2, z: 0 }));
});
