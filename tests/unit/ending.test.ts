import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { newCharacter } from '../../src/content/character.ts';
import { createRandom } from '../../src/core/random.ts';
import { outcomeOf } from '../../src/game/ending/outcome.ts';
import { partyRound } from '../../src/game/ending/fireworks.ts';
import { createTimeline } from '../../src/game/ending/timeline.ts';
import type { Clock } from '../../src/simulation/types.ts';

afterEach(resetCfg);

const player = (id: string, team: string, role: 'player' | 'keeper' = 'player') => ({ ...newCharacter(), id, team, role });

describe('how it went for her', () => {
  const cast = [player('ann', 'red'), player('bea', 'red', 'keeper'), player('cat', 'red'), player('dan', 'blue', 'keeper'), player('eve', 'blue')];
  const over = (winner: string | null): Clock => ({ phase: 'over', phaseTime: 0, half: 1, seconds: 0, golden: false, winner });
  const outcome = (winner: string | null) => outcomeOf({ cast, mine: 'ann', teams: ['red', 'blue'] }, { score: { blue: 4, red: 3 }, clock: over(winner) });

  it.each([['red', 'won'], ['blue', 'lost'], [null, 'drew']] as const)('winner %s: she %s', (winner, ending) => {
    expect(outcome(winner).result).toEqual({ ending, left: { team: 'red', score: 3 }, right: { team: 'blue', score: 4 } });
  });

  it('puts the players in front of the keepers', () => {
    const { mine, mates, others } = outcome('red');
    expect([mine.id, ...mates.map(({ id }) => id)]).toEqual(['ann', 'cat', 'bea']);
    expect(others.map(({ id }) => id)).toEqual(['eve', 'dan']);
  });
});

describe('the party', () => {
  const round = (number: number, { effects = 1, calm = false } = {}) => partyRound(number, { effects, calm, color: '#2f8bff', random: createRandom(1) });
  const count = (bangs: ReturnType<typeof round>, effect: string) => bangs.filter((each) => each.effect === effect).length;

  it('gets smaller, and then goes on like that', () => {
    const last = cfg('ending.party.rounds').length - 1;
    expect(count(round(0), 'firework')).toBeGreaterThan(count(round(last), 'firework'));
    expect(round(last + 20)).toEqual(round(last));
    expect(count(round(last), 'firework')).toBeGreaterThan(0);
  });

  it('is off when she turned it off, and quieter when she wants it calm', () => {
    expect(round(0, { effects: 0 })).toEqual([]);
    const calm = round(0, { calm: true });
    expect(count(calm, 'firework')).toBeLessThan(count(round(0), 'firework'));
    expect([count(calm, 'goal-confetti'), count(calm, 'light-beams')]).toEqual([0, 0]);
  });

  it('keeps fireworks from behind the card', () => {
    const { inner } = cfg('ending.party.sky');
    const fireworks = round(0).filter(({ effect }) => effect === 'firework');
    expect(fireworks.every(({ at }) => Math.abs(at.x) >= inner)).toBe(true);
    expect(fireworks.some(({ at }) => at.x < 0) && fireworks.some(({ at }) => at.x > 0)).toBe(true);
  });

  it('survives having no rounds at all', () => {
    setCfg('ending.party.rounds', []);
    expect(round(0)).toEqual([]);
  });
});

it('does what is due once and in order, also after a long wait', () => {
  const timeline = createTimeline();
  const done: string[] = [];
  timeline.in(2, () => done.push('second'));
  timeline.in(1, () => {
    done.push('first');
    timeline.in(1, () => done.push('added'));
  });
  timeline.advance(0.9);
  expect(done).toEqual([]);
  timeline.advance(5);
  expect(done).toEqual(['first', 'second']);
  timeline.advance(1);
  timeline.advance(1);
  expect(done).toEqual(['first', 'second', 'added']);
});
