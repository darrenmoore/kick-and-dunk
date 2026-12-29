import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { createLevel } from '../../src/simulation/excitement/level.ts';
import type { CloseCall } from '../../src/simulation/excitement/moment.ts';
import { createWatcher } from '../../src/simulation/excitement/watcher.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { personIn, playMatch, setUp } from './bots.ts';
import { plainArena } from './practice.ts';

const perSecond = cfg('game.simulation.stepsPerSecond');
const setup = setUp(plainArena(), 1, 3);
const [her = '', friend = ''] = setup.players.filter(({ team, role }) => team === 'blue' && role === 'player').map(({ id }) => id);
const [foe = '', other = ''] = setup.players.filter(({ team, role }) => team === 'red' && role === 'player').map(({ id }) => id);

type Place = readonly [x: number, z: number];
/** Where somebody is after so many seconds. */
type Path = (time: number) => Place;
interface Scene { seconds: number; paths: Record<string, Path>; carrier?: string | ((time: number) => string | undefined); ball?: Path; events?: (time: number, state: MatchState) => MatchEvent[]; phase?: 'play' | 'scored' }

/** Everybody goes along their own path, and those without one stand far away. Gives back what the watcher found. */
function watch({ seconds, paths, carrier, ball, events = () => [], phase = 'play' }: Scene): CloseCall[] {
  const watcher = createWatcher();
  const at = (time: number, tick: number): MatchState => {
    const state = structuredClone(createMatch(setup).state);
    const holder = typeof carrier === 'function' ? carrier(time) : carrier;
    state.tick = tick;
    if (state.clock) state.clock.phase = phase;
    state.players.forEach((player, i) => {
      const path = paths[player.id] ?? (() => [i % 2 ? 9 : -9, 5] as const);
      const [[x, z], [wasX, wasZ]] = [path(time), path(time - 1 / perSecond)];
      player.position = { x, y: 0, z };
      player.velocity = { x: (x - wasX) * perSecond, y: 0, z: (z - wasZ) * perSecond };
      player.ball = player.id === holder ? 0 : null;
    });
    const [only] = state.balls;
    const from = ball ?? (holder ? paths[holder] : undefined);
    if (only && from) {
      const [[x, z], [wasX, wasZ]] = [from(time), from(time - 1 / perSecond)];
      Object.assign(only, { live: true, held: holder ? 'feet' : 'free', holder: holder ?? null, lastTouch: holder ?? her });
      only.position = { x, y: 0.11, z };
      only.velocity = { x: (x - wasX) * perSecond, y: 0, z: (z - wasZ) * perSecond };
    }
    return state;
  };
  let before = at(0, 0);
  return Array.from({ length: Math.round(seconds * perSecond) }, (_, i) => {
    const time = (i + 1) / perSecond;
    const now = at(time, i + 1);
    const found = watcher.step(before, now, events(time, now));
    before = now;
    return found;
  }).flat();
}
const only = (found: CloseCall[], moment: string) => found.filter((call) => call.moment === moment);
const tackleAt = (when: number, from: string | null = null) => (time: number, state: MatchState): MatchEvent[] => {
  const tackler = state.players.find(({ id }) => id === foe);
  return tackler && Math.abs(time - when) < 0.5 / perSecond ? [{ type: 'tackle', player: foe, at: tackler.position, from }] : [];
};

describe('what is a close call', () => {
  const running: Path = (time) => [-3 + time * 6, 0];

  it('is running past somebody with the ball, once', () => {
    const found = only(watch({ seconds: 1.5, carrier: her, paths: { [her]: running, [foe]: () => [0, 0.9] } }), 'past');
    expect(found).toMatchObject([{ player: her, past: [foe], of: 'runner' }]);
    expect(found[0]?.good).toBeGreaterThan(0.3);
    expect(found[0]?.good).toBeLessThanOrEqual(1);
  });

  it('is better the nearer she was', () => {
    const [near, wide] = [0.8, 1.5].map((z) => only(watch({ seconds: 1.5, carrier: her, paths: { [her]: running, [foe]: () => [0, z] } }), 'past')[0]?.good ?? 0);
    expect(near).toBeGreaterThan(wide ?? 1);
  });

  it.each<[string, Partial<Scene>]>([
    ['without the ball', { carrier: friend }],
    ['far away from them', { paths: { [her]: running, [foe]: () => [0, 4] } }],
    ['past her own friend', { paths: { [her]: running, [friend]: () => [0, 0.9] } }],
    ['by somebody else running past her', { paths: { [her]: () => [0, 0], [foe]: running } }],
    ['while everybody is put back in place', { phase: 'scored' }],
  ])('is not running %s', (_, change) => {
    expect(watch({ seconds: 1.5, carrier: her, paths: { [her]: running, [foe]: () => [0, 0.9] }, ...change })).toEqual([]);
  });

  it('is a tackle that just misses her, and not one that gets the ball or is nowhere near', () => {
    const paths = { [her]: running, [foe]: (() => [0, 1.4]) as Path };
    expect(only(watch({ seconds: 1, carrier: her, paths, events: tackleAt(0.5) }), 'missed')).toMatchObject([{ player: her, past: [foe] }]);
    expect(only(watch({ seconds: 1, carrier: her, paths, events: tackleAt(0.5, her) }), 'missed')).toEqual([]);
    expect(only(watch({ seconds: 1, carrier: her, paths: { ...paths, [foe]: () => [8, 5] }, events: tackleAt(0.5) }), 'missed')).toEqual([]);
  });

  it('is weaving through two of them, and says that as well as the second one', () => {
    const paths: Record<string, Path> = { [her]: (time) => [-5 + time * 5, 0], [foe]: () => [-2, 0.9], [other]: () => [4, -0.9] };
    const found = watch({ seconds: 2.4, carrier: her, paths });
    expect(only(found, 'past')).toHaveLength(2);
    expect(only(found, 'weaving')).toMatchObject([{ player: her, row: 2 }]);
    expect(only(found, 'weaving')[0]?.past).toContain(other);
  });

  it('is a longer row with every dodge, until she loses the ball', () => {
    const third = setup.players.find(({ team, role }) => team === 'red' && role === 'keeper')?.id ?? '';
    const paths: Record<string, Path> = { [her]: (time) => [-6 + time * 5, 0], [foe]: () => [-3, 0.9], [other]: () => [1, -0.9], [third]: () => [5, 0.9] };
    const rows = (carrier: Scene['carrier']) => watch({ seconds: 2.7, carrier, paths }).map(({ row }) => row);
    expect(rows(her)).toEqual([1, 1, 2, 1, 3]);
    // Taken off her for a moment between the second and the third.
    expect(rows((time) => (time > 1.8 && time < 1.9 ? foe : her))).toEqual([1, 1, 2, 1]);
  });

  it('is only a dodge if it has worked: she still has the ball a moment later, or a friend has', () => {
    const paths = { [her]: running, [foe]: (() => [0, 0.9]) as Path, [friend]: (() => [4, 3]) as Path };
    const after = (next: string | undefined) => only(watch({ seconds: 1.6, carrier: (time) => (time < 0.65 ? her : time < 0.8 ? undefined : next), paths }), 'past');
    expect(after(her)).toHaveLength(1);
    expect(after(friend)).toHaveLength(1);
    expect(after(foe)).toEqual([]);
    expect(after(undefined), 'a shot that is still on its way').toEqual([]);
  });

  it('is a sharp turn right beside one of them, and not one with nobody there or towards them', () => {
    const turning: Path = (time) => (time < 0.6 ? [-3 + time * 6, 0] : [0.6, (0.6 - time) * 6]);
    expect(only(watch({ seconds: 1.2, carrier: her, paths: { [her]: turning, [foe]: () => [1.8, 0.3] } }), 'turn').length).toBe(1);
    expect(only(watch({ seconds: 1.2, carrier: her, paths: { [her]: turning } }), 'turn')).toEqual([]);
    expect(only(watch({ seconds: 0.9, carrier: her, paths: { [her]: turning, [foe]: () => [0.9, -2.2] } }), 'turn'), 'towards them').toEqual([]);
    expect(only(watch({ seconds: 1.2, carrier: her, paths: { [her]: running, [foe]: () => [1.8, 0.8] } }), 'turn')).toEqual([]);
  });

  it('is a ball that goes right between two of them', () => {
    const flying: Path = (time) => [-4 + time * 14, 0];
    const gap = (wide: number): Record<string, Path> => ({ [her]: () => [-5, 0], [foe]: () => [0, wide], [other]: () => [0, -wide] });
    expect(only(watch({ seconds: 0.6, ball: flying, paths: gap(1) }), 'through')).toMatchObject([{ player: her, of: 'ball' }]);
    expect(only(watch({ seconds: 0.6, ball: flying, paths: gap(4) }), 'through')).toEqual([]);
  });
});

describe('how exciting it is', () => {
  const place = (state: MatchState, x: number) => {
    state.players.forEach((player) => { player.ball = player.id === her ? 0 : null; if (player.id === her) player.position = { x, y: 0, z: 0 }; });
    for (const ball of state.balls) ball.position = { x, y: 0.11, z: 0 };
    if (state.clock) state.clock.phase = 'play';
    return state;
  };
  const settle = (state: MatchState, seconds: number, level = createLevel({ ...setup, myTeam: 'blue', people: [her] })) => {
    for (let i = 0; i < seconds * perSecond; i++) level.step(Object.assign(state, { tick: state.tick + 1 }), [], []);
    return level;
  };
  const fresh = () => structuredClone(createMatch(setup).state);

  it('goes up near the goal and sinks again', () => {
    const level = settle(place(fresh(), 0), 12);
    const calm = level.now;
    settle(place(fresh(), 9), 6, level);
    expect(level.now).toBeGreaterThan(calm + 0.15);
    settle(place(fresh(), 0), 20, level);
    expect(level.now).toBeCloseTo(calm, 1);
  });

  it('is nearly quiet in the middle and high when she has the ball by the goal, in whole matches', () => {
    const seen = { middle: [] as number[], close: [] as number[] };
    for (const seed of [21, 22, 23]) {
      const plain = setUp(plainArena(), seed, 2);
      const person = personIn(plain);
      const [watcher, level] = [createWatcher(), createLevel({ ...plain, myTeam: 'blue', people: [person] })];
      let before: MatchState | undefined;
      playMatch(plain, 'medium', 'clumsy', (state, events) => {
        const now = structuredClone(state);
        level.step(now, events, watcher.step(before ?? now, now, events));
        before = now;
        const holder = now.players.find(({ ball }) => ball !== null);
        if (now.clock?.phase !== 'play' || holder?.team !== 'blue') return;
        const { x, z } = holder.position;
        if (Math.abs(x) < 3) seen.middle.push(level.now);
        else if (Math.hypot(plain.arena.pitch.length / 2 - x, z) < 4) seen.close.push(level.now);
      });
    }
    const mean = (list: number[]) => list.reduce((sum, each) => sum + each, 0) / list.length;
    expect(mean(seen.middle)).toBeLessThan(0.3);
    expect(mean(seen.close)).toBeGreaterThan(mean(seen.middle) + 0.25);
  }, 60_000);

  it('jumps for a goal of hers and drops for one of theirs', () => {
    const goal = (team: string): MatchEvent => ({ type: 'goal', team, player: her, points: 1, side: 'right', long: false, ball: 0, at: { x: 9, y: 0, z: 0 } });
    const after = (team: string) => {
      const level = settle(place(fresh(), 9), 6);
      level.step(fresh(), [goal(team)], []);
      return level.now;
    };
    expect(after('blue')).toBe(1);
    expect(after('red')).toBeLessThan(0.1);
  });

  it('holds its breath only for a big shot while it is exciting', () => {
    const charging = (x: number) => { const state = place(fresh(), x); for (const player of state.players) if (player.id === her) player.charge = 0.45; return state; };
    const level = settle(place(fresh(), 0), 1);
    settle(charging(6), 0.1, level);
    expect(level.hush, 'nobody is excited yet').toBe(false);
    level.raise(1);
    settle(charging(-6), 0.1, level);
    expect(level.hush, 'far from the goal').toBe(false);
    level.raise(1);
    settle(charging(6), 0.1, level);
    expect(level.hush).toBe(true);
  });

  it('lets out its breath with her shot, softly when there is none, and not at all after a moment', () => {
    /** Winds up for so long, and then this happens. */
    const after = (seconds: number, events: MatchEvent[]) => {
      const level = settle(place(fresh(), 6), 1);
      level.raise(1);
      const winding = place(fresh(), 6);
      winding.tick = 6000;
      for (const player of winding.players) player.charge = player.id === her ? 0.45 : 0;
      settle(winding, seconds, level);
      expect(level.hush).toBe(true);
      const now = place(fresh(), 6);
      now.tick = winding.tick + 1;
      level.step(now, events, []);
      return level;
    };
    const kick: MatchEvent = { type: 'kick', player: her, ball: 0, strength: 1, at: { x: 6, y: 0, z: 0 } };
    expect(after(0.4, [kick])).toMatchObject({ hush: false, letOut: 'kick' });
    expect(after(0.4, [])).toMatchObject({ hush: false, letOut: 'nothing' });
    expect(after(0.05, [kick])).toMatchObject({ hush: false, letOut: null });
  });
});

it('is nothing that the match itself knows about', () => {
  const others = readdirSync('src/simulation', { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts') && !file.startsWith('excitement'));
  expect(others.length).toBeGreaterThan(5);
  expect(others.filter((file) => readFileSync(`src/simulation/${file}`, 'utf8').includes('excitement'))).toEqual([]);
});
