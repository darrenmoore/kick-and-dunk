import { describe, expect, it, vi } from 'vitest';
import { matchTypeIds } from '../../src/content/lookup.ts';
import { repaired } from '../../src/game/arcade/choice.ts';
import { planArcade } from '../../src/game/arcade/plan.ts';
import { replay } from '../../src/game/saved/replay.ts';
import { matchFor } from '../../src/simulation/match_type.ts';
import { playAndKeep } from './saved.ts';

vi.setConfig({ testTimeout: 60_000 });

describe('every kind of match in Arcade', () => {
  it.each(matchTypeIds())('%s is played to its end, has a winner, and plays the same again from its recipe', (kind) => {
    const { recipe } = planArcade({ ...repaired(undefined), against: 'thailand', kind }, new URLSearchParams('seed=11&assist=0.5')).start();
    const { setup } = recipe;
    // A short half shows as much as a long one, and ten players take a while. None at all means no clock.
    const rules = { ...matchFor(kind).rules, secondsPerHalf: Math.min(matchFor(kind).rules.secondsPerHalf, 45) };
    const { game, state } = playAndKeep({ ...recipe, setup: { ...setup, rules } }, { longest: 60 * 60 * 30 });
    const [ours = 0, theirs = 0] = Object.values(state.score);
    expect(state.clock?.phase).toBe('over');
    expect(state.players).toHaveLength(matchFor(kind).playersPerSide * 2);
    for (const { position } of state.players) expect(Number.isFinite(position.x + position.z)).toBe(true);
    expect(rules.draw === 'none' || ours !== theirs).toBe(true);
    expect(Math.max(ours, theirs)).toBeGreaterThanOrEqual(rules.targetScore);
    expect(replay(game)).toEqual({ result: 'same' });
  });
});
