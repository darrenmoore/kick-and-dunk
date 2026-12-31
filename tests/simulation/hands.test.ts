import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { arenaShape } from '../../src/simulation/arena_shape.ts';
import type { Command } from '../../src/simulation/types.ts';
import { only, plainArena, types, versus } from './practice.ts';

const { length } = plainArena().pitch;
const HOOP = arenaShape(plainArena()).ends[1].hoop;
const RIGHT = { x: 1, z: 0 };
const WAYS = [{ x: 0, z: 0 }, RIGHT, { x: 0, z: 1 }, { x: -1, z: 0 }];
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

afterEach(resetCfg);

/** Kim, Ann's keeper, has the ball in her hands by their goal on the left. Bo and Lee are far away. */
function kimHasIt(ann = { x: -3, z: 1 }, seed = 1) {
  const game = versus(null, { seed, helped: ['ann'] });
  Object.assign(game.bo.position, { x: length / 2 - 1, z: -4 });
  Object.assign(game.kim.position, { x: -length / 2 + 0.8, z: 0 });
  Object.assign(game.ball.position, { x: -length / 2 + 1, y: 0.2, z: 0 });
  for (let i = 0; i < 60 && game.ball.holder !== 'kim'; i++) game.play(1 / 60);
  Object.assign(game.ann.position, { ...ann, y: 0 });
  return game;
}

/** Kim gives it to Ann, who does this until she has it. Everything that happened. */
function give(game: ReturnType<typeof kimHasIt>, does: (away: number) => Partial<Command> = () => ({}), most = 2) {
  const to = { x: game.ann.position.x - game.kim.position.x, z: game.ann.position.z - game.kim.position.z };
  const events = game.all(1 / 60, { kim: { pass: true, move: to } });
  for (let time = 0; time < most && game.ball.holder === null; time += 1 / 60) {
    const { x, y, z } = game.ball.position;
    events.push(...game.all(1 / 60, { ann: does(Math.hypot(x - game.ann.position.x, y - 0.85, z - game.ann.position.z)) }));
  }
  return events;
}

describe('a throw to a friend', () => {
  it('is caught in the hands, whichever way they run', () => {
    setCfg('game.keeper.rolls', 0);
    for (const move of WAYS) {
      const game = kimHasIt();
      give(game, () => ({ move }));
      expect(game.ball, JSON.stringify(move)).toMatchObject({ holder: 'ann', held: 'hands' });
    }
  });

  it('is only caught by a press a moment too soon, and not thrown or put down again', () => {
    setCfg('game.keeper.rolls', 0);
    for (const button of ['shoot', 'special'] as const) {
      const game = kimHasIt();
      const events = give(game, (away) => ({ [button]: away < 1.2 }));
      events.push(...game.play(0.05, { [button]: true }), ...game.play(0.4));
      expect(game.ball, button).toMatchObject({ holder: 'ann', held: 'hands' });
      expect(only(events, 'throw')).toHaveLength(1);
    }
  });

  it('is at the feet of an opponent who gets there first', () => {
    setCfg('game.keeper.rolls', 0);
    const game = kimHasIt();
    // Ann is taken away, and Bo stands where it comes down.
    give(game, undefined, 0);
    Object.assign(game.bo.position, game.ann.position);
    Object.assign(game.ann.position, { x: 3, z: 4 });
    game.play(1);
    expect(game.ball).toMatchObject({ holder: 'bo', held: 'feet' });
  });
});

describe('what a keeper gives out', () => {
  it('is thrown about half of the time and otherwise rolled, and each gets there as it looks', () => {
    setCfg('game.keeper.rolls', 0.5);
    const given = SEEDS.map((seed) => {
      const game = kimHasIt(undefined, seed);
      const events = give(game);
      const rolled = types(events).includes('pass');
      expect(game.ball, `${seed}`).toMatchObject({ holder: 'ann', held: rolled ? 'feet' : 'hands' });
      return rolled;
    });
    const share = given.filter(Boolean).length / given.length;
    expect(share).toBeGreaterThan(0.3);
    expect(share).toBeLessThan(0.7);
  });

  it('is the same however often the hints ask what a pass would do', () => {
    const played = (asks: number) => {
      const game = kimHasIt(undefined, 7);
      for (let i = 0; i < asks; i++) game.match.passNow('kim');
      give(game);
      return game.match.state;
    };
    expect(played(5)).toEqual(played(0));
  });

  it('is not rolled when somebody is in the way', () => {
    setCfg('game.keeper.rolls', 1);
    const game = kimHasIt({ x: -1, z: 0 });
    Object.assign(game.bo.position, { x: -4, z: 0 });
    expect(types(give(game, undefined, 0.1))).toContain('throw');
  });
});

it('stays in the hands when it is taken out of somebody\'s hands, and at the feet from their feet', () => {
  for (const held of ['hands', 'feet'] as const) {
    const got = SEEDS.slice(0, 20).flatMap((seed) => {
      const game = versus(null, { seed });
      Object.assign(game.ann.position, { x: 0, z: 0 });
      Object.assign(game.bo.position, { x: 1.2, z: 0 });
      Object.assign(game.ball, { holder: 'ann', held });
      game.ann.ball = game.ball.id;
      const events = game.all(0.1, { bo: { pass: true, move: { x: -1, z: 0 } } });
      return only(events, 'tackle').some(({ from }) => from === 'ann') && game.ball.holder === 'bo' ? [game.ball.held] : [];
    });
    expect(got.length).toBeGreaterThan(5);
    expect(new Set(got)).toEqual(new Set([held]));
  }
});

it('goes on in the hands after a hoop, and at the feet after a goal', () => {
  for (const [at, held] of [['hoop', 'hands'], ['goal', 'feet']] as const) {
    const game = versus({});
    game.play(cfg('game.match.firstKickOffSeconds') + 0.1);
    Object.assign(game.ann, { ball: null });
    Object.assign(game.lee.position, { x: 0, z: 5 });
    Object.assign(game.ball, { holder: null, held: 'free', lastTouch: 'ann', ...(at === 'goal'
      ? { position: { x: length / 2 - 0.4, y: 0.2, z: 0 }, velocity: { x: 12, y: 0, z: 0 } }
      : { position: { x: HOOP.x, y: HOOP.y + 0.6, z: HOOP.z }, velocity: { x: 0, y: -1, z: 0 } }) });
    const events = game.play(cfg('game.match.scoredSeconds') + 0.3);
    expect(types(events)).toContain(at);
    expect(game.match.state.clock?.phase).toBe('kick-off');
    expect(game.ball).toMatchObject({ holder: 'bo', held });
  }
});
