import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { watchForGold } from '../../src/game/campaign/gold.ts';
import { createAttempt } from '../../src/game/training/attempt.ts';
import type { MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { only, plainArena, put, sureShots, versus, withBall } from './practice.ts';

const PLAYERS = [{ id: 'ann', team: 'blue' }, { id: 'kim', team: 'blue' }, { id: 'bo', team: 'red' }, { id: 'lee', team: 'red' }];
const { width, length } = plainArena().pitch;
const cast = { her: { id: 'ann', team: 'blue' }, them: { id: 'bo', team: 'red' }, keeper: { id: 'lee', team: 'red' }, mate: { id: 'kim', team: 'blue' } };

afterEach(resetCfg);

type Watcher = ReturnType<typeof watchForGold>;
const watch = (rule: string, mine = 'ann') => watchForGold(rule, { mine, players: PLAYERS });

/** Ann does this move in the simulation, and everybody who watches hears what happened, step by step. */
function does(move: string, watchers: readonly Watcher[], plays: (heard: readonly MatchEvent[]) => MatchState['plays'] = () => ({})): MatchEvent[] {
  const attempt = createAttempt(move, { arena: plainArena(), cast, defender: 'stands', keeper: undefined, seed: 1 });
  const heard: MatchEvent[] = [];
  watchers.forEach((each) => each.step([], { plays: plays(heard) }));
  for (let i = 0; i < 3.5 * cfg('game.simulation.stepsPerSecond'); i++) {
    const events = attempt.step();
    heard.push(...events);
    watchers.forEach((each) => each.step(events, { plays: plays(heard) }));
  }
  if (!attempt.cameOff) throw new Error(`${move} did not come off`);
  return heard;
}

describe.each([
  ['three-dodges', ['dodge', 'dodge', 'dodge']],
  ['two-dunks', ['slam-dunk', 'mega-dunk']],
  ['two-flicks-over', ['rainbow-flick', 'rainbow-flick']],
  ['five-moves', ['dodge', 'header', 'jump-shot', 'rocket-kick', 'rainbow-flick']],
])('the gold stamp for %s', (rule, moves) => {
  it('comes with the last of them and not before', () => {
    const gold = watch(rule);
    for (const [i, move] of moves.entries()) {
      expect(gold.done(), `after ${i}`).toBe(false);
      does(move, [gold]);
    }
    expect(gold.done()).toBe(true);
  });

  it('is for whoever did it, by the person and not by the player', () => {
    const [friend, other, whoPlaysAnn] = [watch(rule, 'kim'), watch(rule, 'bo'), watch(rule, 'kim')];
    const annsOwn = watch(rule, 'ann');
    for (const move of moves) {
      does(move, [friend, other]);
      does(move, [whoPlaysAnn, annsOwn], () => ({ kim: 'ann' }));
    }
    expect([friend.done(), other.done(), annsOwn.done()]).toEqual([false, false, false]);
    expect(whoPlaysAnn.done()).toBe(true);
  });
});

it('five times the same move is not five moves', () => {
  const gold = watch('five-moves');
  for (let i = 0; i < 5; i++) does('dodge', [gold]);
  expect(gold.done()).toBe(false);
});

it('a dunk stays hers when she plays somebody else by the time it is counted', () => {
  const gold = watch('two-dunks', 'kim');
  // She was Ann until the ball left her hands.
  const until = (heard: readonly MatchEvent[]): MatchState['plays'] => (heard.some(({ type }) => type === 'throw') ? {} : { kim: 'ann' });
  for (let i = 0; i < 2; i++) does('slam-dunk', [gold], until);
  expect(gold.done()).toBe(true);
});

it('a goal is not hers when the computer had the ball at the feet of the player whom she played before', () => {
  const at = { x: 0, y: 0, z: 0 };
  // She passed as Ann and is Kim now. The ball came back to Ann, who is the computer's, and went in off her.
  const goal: MatchEvent = { type: 'goal', side: 'right', team: 'blue', player: 'ann', points: 1, long: false, ball: 0, at };
  const passed = (gold: Watcher) => {
    gold.step([], { plays: { kim: 'ann' } });
    gold.step([{ type: 'pass', player: 'ann', ball: 0, strength: 1, at }, { type: 'wall', ball: 0, strength: 1, at }], { plays: {} });
  };
  const [hers, computers] = [watch('wall-pass-goal', 'kim'), watch('wall-pass-goal', 'kim')];
  passed(hers);
  hers.step([goal], { plays: {} });
  expect(hers.done()).toBe(true);

  passed(computers);
  computers.step([{ type: 'control', player: 'ann', ball: 0, at }], { plays: {} });
  computers.step([goal], { plays: {} });
  expect(computers.done()).toBe(false);
});

it('a country without a rule that exists never gives one', () => {
  const [none, wrong] = [watchForGold(undefined, { mine: 'ann', players: PLAYERS }), watch('toString')];
  does('dodge', [none, wrong]);
  expect([none.done(), wrong.done()]).toEqual([false, false]);
});

describe('the gold stamp for scoring after a wall pass', () => {
  const RIGHT = { x: 1, z: 0 };
  /** Ann, with Bo and his keeper far away, and somebody who listens to every step. */
  function alone() {
    sureShots();
    const game = versus();
    const gold = watch('wall-pass-goal');
    const step = game.match.step.bind(game.match);
    game.match.step = (commands) => {
      const events = step(commands);
      gold.step(events, game.match.state);
      return events;
    };
    const away = () => {
      Object.assign(game.bo.position, { x: -length / 2 + 2, z: width / 2 - 1 });
      Object.assign(game.lee.position, { x: -length / 2 + 2, z: width / 2 - 3 });
    };
    away();
    return { ...game, gold, away };
  }
  type Game = ReturnType<typeof alone>;
  function wallPass(game: Game): void {
    withBall(game, -2, -width / 2 + 2.8, 'right');
    game.play(0.25, { move: RIGHT });
    const at = { x: 0.7, z: -0.7 };
    game.play(0.08, { move: at });
    const events = [...game.tap('pass', at), ...game.play(1, { move: RIGHT })];
    expect(only(events, 'wall').length).toBeGreaterThan(0);
    expect(game.ball.holder).toBe('ann');
  }
  function score(game: Game): void {
    game.away();
    // Straight in front of the goal, still with the same ball.
    put(game, length / 2 - 4, 0, 'right');
    game.play(0.2);
    const events = [...game.play(0.25, { shoot: true, move: RIGHT }), ...game.play(1.2)];
    expect(only(events, 'goal')).toMatchObject([{ player: 'ann' }]);
  }

  it('comes with the goal, and not with the pass', () => {
    const game = alone();
    wallPass(game);
    expect(game.gold.done()).toBe(false);
    score(game);
    expect(game.gold.done()).toBe(true);
  });

  it('does not come with a goal without the wall', () => {
    const game = alone();
    withBall(game, 0, 0, 'right');
    score(game);
    expect(game.gold.done()).toBe(false);
  });

  it('does not come when the others had the ball between', () => {
    const game = alone();
    wallPass(game);
    // Bo gets it at his feet, and then she has it back.
    put(game, 0, 4, 'camera');
    Object.assign(game.ann, { ball: null });
    Object.assign(game.ball, { held: 'free', holder: null, position: { ...game.bo.position, x: game.bo.position.x + 0.3, y: cfg('game.ball.radius') }, velocity: { x: 0, y: 0, z: 0 } });
    expect(only(game.play(0.5), 'control')).toMatchObject([{ player: 'bo' }]);
    Object.assign(game.bo, { ball: null });
    Object.assign(game.ball, { held: 'free', holder: null });
    withBall(game, 0, 0, 'right');
    score(game);
    expect(game.gold.done()).toBe(false);
  });
});
