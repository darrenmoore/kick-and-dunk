import { describe, expect, it, vi } from 'vitest';
import { byHer, byThem, byUs, createStory, winningScore } from '../../src/game/ending/story.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { personIn, playMatch, setUp } from './bots.ts';
import { plainArena } from './practice.ts';

// Whole matches, and the computer may have more to do than this.
vi.setConfig({ testTimeout: 30_000 });

const arena = plainArena();

describe('the story of a whole match', () => {
  it.each([1, 2, 3])('adds up to what the match itself says (%i)', (seed) => {
    const setup = setUp(arena, seed, 2, { secondsPerHalf: 40 });
    const mine = personIn(setup);
    const story = createStory({ mine, players: setup.players, rules: setup.rules });
    const tally = playMatch(setup, 'medium', 'clumsy', (state, events) => story.step(events, state));
    const told = story.tell();
    expect({ blue: told.ours, red: told.theirs }).toEqual(tally.score);
    expect(byUs(told).length + byThem(told).length).toBe(told.scores.length);
    expect(byHer(told).every(({ team }) => team === 'blue')).toBe(true);
    expect(Object.values(told.saves).reduce((sum, many) => sum + many, 0)).toBe(tally.counts.blue?.save ?? 0);
    expect(Object.values(told.won).reduce((sum, many) => sum + many, 0)).toBe(tally.counts.blue?.tackled ?? 0);
    // Somebody was ahead at the end exactly when one score put them there.
    expect(winningScore(told) !== undefined).toBe(told.ours > told.theirs);
    expect(told.metres).toBeGreaterThan(20);
    expect(told.seconds).toBeLessThan(tally.seconds);
  });
});

describe('one step at a time', () => {
  const PLAYERS = [{ id: 'ann', team: 'blue' }, { id: 'mo', team: 'blue' }, { id: 'xan', team: 'red' }];
  const at = (x: number) => ({ x, y: 0, z: 0 });
  const setup = setUp(arena, 1, 2, { halves: 2, secondsPerHalf: 60 });
  const empty = createMatch(setup).state;
  const state = (clock: Partial<NonNullable<MatchState['clock']>> = {}): MatchState =>
    ({ ...empty, players: [], clock: { phase: 'play', phaseTime: 0, half: 2, seconds: 8, golden: false, winner: null, ...clock } });
  const goal = (team: string, player: string | null, x = 10): MatchEvent => ({ type: 'goal', side: 'right', team, player, points: 1, long: false, ball: 1, at: at(x) });
  const kick = (player: string, x = 0): MatchEvent => ({ type: 'kick', player, ball: 1, strength: 1, at: at(x) });
  const control = (player: string): MatchEvent => ({ type: 'control', player, ball: 1, at: at(4) });

  function tell(steps: readonly (readonly MatchEvent[])[], clock = {}) {
    const story = createStory({ mine: 'ann', players: PLAYERS, rules: setup.rules });
    for (const events of steps) story.step(events, state(clock));
    return story.tell();
  }

  it('knows how far a shot went, but not when somebody touched it on the way', () => {
    expect(tell([[kick('ann')], [goal('blue', 'ann')]]).scores[0]?.metres).toBe(10);
    expect(tell([[kick('ann')], [control('xan')], [goal('blue', 'ann')]]).scores[0]?.metres).toBeUndefined();
  });

  it('never says who scored in their own goal', () => {
    expect(tell([[goal('red', 'ann')], [goal('blue', 'xan')]]).scores.map(({ player }) => player)).toEqual([null, null]);
  });

  it('knows how long was left only in the last half', () => {
    const left = (clock: object) => tell([[goal('blue', 'ann')]], clock).scores[0]?.left;
    expect([left({}), left({ half: 1 }), left({ golden: true })]).toEqual([8, undefined, undefined]);
  });

  it('counts a pass when a teammate gets to it, and not when the others do', () => {
    expect(tell([[kick('ann')], [control('mo')]]).passes).toBe(1);
    expect(tell([[kick('ann')], [control('xan')], [control('mo')]]).passes).toBe(0);
  });
});
