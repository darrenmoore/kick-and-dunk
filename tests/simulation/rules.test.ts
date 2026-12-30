import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { only, plainArena, types, versus } from './practice.ts';

const STEP = 1 / 60;
const line = plainArena().pitch.length / 2;
const rightIn = { position: { x: line - 0.1, y: 0.5, z: 1.2 }, velocity: { x: 20, y: 0, z: 0 } };

afterEach(resetCfg);

type Game = ReturnType<typeof versus>;

const toWhistle = (game: Game) => game.all(cfg('game.match.firstKickOffSeconds') + 2 * STEP);
/** Whoever has it lets go, and it is on its way over the line. */
function letIn(game: Game, side: 'left' | 'right' = 'right') {
  for (const player of game.match.state.players) player.ball = null;
  const { position, velocity } = structuredClone(rightIn);
  const way = side === 'right' ? 1 : -1;
  Object.assign(game.ball, { held: 'free', holder: null, position: { ...position, x: position.x * way }, velocity: { ...velocity, x: velocity.x * way } });
}
const clockOf = ({ match: { state: { clock } } }: Game) => {
  if (!clock) throw new Error('There is no clock');
  return clock;
};

describe('kick-off', () => {
  it('holds everybody still until the whistle, and says how long that is', () => {
    const game = versus({});
    const places = structuredClone(game.match.state.players.map(({ position }) => position));
    const run = { move: { x: 1, z: 1 }, shoot: true };
    const events = game.all(cfg('game.match.firstKickOffSeconds') - 0.1, { ann: run, kim: run, bo: run, lee: run });
    expect(events).toEqual([]);
    expect(game.match.state.players.map(({ position }) => position)).toEqual(places);
    expect(clockOf(game)).toMatchObject({ phase: 'kick-off', seconds: 60 });
    expect(clockOf(game).startsIn).toBeCloseTo(0.1);
    expect(only(game.all(0.2, { ann: run }), 'whistle')).toMatchObject([{ why: 'kick-off' }]);
    expect(clockOf(game).phase).toBe('play');
    expect(game.ann.position.x).toBeGreaterThan(places[0]!.x);
  });

  it('does not take a button that was held down since before the whistle for a press', () => {
    const game = versus({});
    game.ann.ball = null;
    Object.assign(game.ball, { held: 'free', holder: null, position: { x: 5, y: 0.2, z: 4 } });
    const held = { ann: { special: true } };
    game.all(cfg('game.match.firstKickOffSeconds') - 0.1, held);
    expect(types(game.all(0.5, held))).not.toContain('jump');
    game.all(STEP);
    expect(types(game.all(STEP, held))).toContain('jump');
  });

  it('gives the ball to the first team, in the middle', () => {
    const game = versus({});
    expect(game.ball).toMatchObject({ holder: 'ann', held: 'feet' });
    expect(Math.hypot(game.ball.position.x, game.ball.position.z)).toBeCloseTo(0);
  });

  it.each([['right', 'bo'], ['left', 'ann']] as const)('after a score on the %s, everybody is back and %s has the ball', (side, who) => {
    const game = versus({});
    toWhistle(game);
    Object.assign(game.ann.position, { x: 3, z: 4 });
    letIn(game, side);
    expect(types(game.all(STEP))).toContain('goal');
    const left = clockOf(game).seconds;
    expect(clockOf(game).phase).toBe('scored');
    game.all(cfg('game.match.scoredSeconds') + 0.1);
    expect(clockOf(game).phase).toBe('kick-off');
    expect(game.ball.holder).toBe(who);
    expect(game.ann.position.x).toBeLessThan(0);
    expect(game.bo.position.x).toBeGreaterThan(0);
    game.all(cfg('game.match.kickOffSeconds') + STEP);
    expect(clockOf(game).phase).toBe('play');
    expect(clockOf(game).seconds).toBeGreaterThan(left - 0.1);
  });
});

describe('the clock', () => {
  it('ends the match with the winner', () => {
    const game = versus({});
    toWhistle(game);
    letIn(game);
    const events = game.all(70);
    expect(only(events, 'over')).toEqual([{ type: 'over', winner: 'blue' }]);
    expect(only(events, 'whistle').map(({ why }) => why)).toEqual(['kick-off', 'full-time']);
    expect(clockOf(game)).toMatchObject({ phase: 'over', winner: 'blue' });
  });

  it('ends with the winners celebrating, and not the others', () => {
    const game = versus({ secondsPerHalf: 5 });
    toWhistle(game);
    letIn(game);
    while (clockOf(game).phase !== 'over') game.all(STEP);
    const celebrating = game.match.state.players.filter(({ action }) => action === 'celebrate').map(({ id }) => id);
    expect(celebrating).toEqual(['ann', 'kim']);
  });

  it('counts a score on the very last step', () => {
    const game = versus({ secondsPerHalf: 5 });
    toWhistle(game);
    while (clockOf(game).seconds > 1.5 * STEP) game.all(STEP);
    letIn(game);
    expect(types(game.all(STEP))).toContain('goal');
    expect(clockOf(game).seconds).toBe(0);
    expect(only(game.all(4), 'over')).toMatchObject([{ winner: 'blue' }]);
  });

  it('lets a throw that is in the air when time is up finish, and counts it', () => {
    // Whether it is a good throw is not what this is about.
    for (const luck of ['game.aim.wobble', 'game.aim.crowded.metres'] as const) setCfg(luck, 0);
    const game = versus({ secondsPerHalf: 3 });
    toWhistle(game);
    Object.assign(game.lee.position, { x: 0, z: 4 });
    game.all(1, { ann: { move: { x: 1, z: 0 } } });
    game.all(0.1, { ann: { special: true } });
    while (clockOf(game).seconds > 0.3) game.all(STEP);
    game.all(STEP, { ann: { shoot: true } });
    const events = game.all(5);
    expect(types(events).indexOf('hoop')).toBeGreaterThan(-1);
    expect(types(events).indexOf('over')).toBeGreaterThan(types(events).indexOf('hoop'));
  });

  it.each([0.02, 0.8])('lets a shot along the ground from 8 m finish too, after holding the button for %s seconds', (hold) => {
    const game = versus({ secondsPerHalf: 5, draw: 'none' });
    toWhistle(game);
    Object.assign(game.lee.position, { x: 0, z: 5 });
    Object.assign(game.bo.position, { x: -5, z: 5 });
    while (clockOf(game).seconds > hold + 0.1) game.all(STEP);
    const { ahead } = cfg('game.ball.dribble');
    Object.assign(game.ann.position, { x: line - 8, z: 0 });
    Object.assign(game.ball.position, { x: line - 8 + ahead, z: 0 });
    game.ann.facing = Math.PI / 2;
    game.all(hold, { ann: { shoot: true } });
    const events = game.all(5);
    expect(types(events)).toContain('goal');
    expect(only(events, 'over')).toMatchObject([{ winner: 'blue' }]);
  });

  it('does not wait for a keeper who is holding the ball', () => {
    const game = versus({ secondsPerHalf: 5, draw: 'none' });
    toWhistle(game);
    while (clockOf(game).seconds > 1) game.all(STEP);
    game.ann.ball = null;
    Object.assign(game.ball, { held: 'free', holder: null, position: { ...game.kim.position, y: 0.5 } });
    game.all(0.2);
    expect(game.ball.holder).toBe('kim');
    expect(only(game.all(0.9), 'over')).toEqual([{ type: 'over', winner: null }]);
  });

  it('counts nothing once it is over, though they can still run about', () => {
    const game = versus({ secondsPerHalf: 5, draw: 'none' });
    toWhistle(game);
    game.all(5.1);
    const from = game.ann.position.z;
    letIn(game);
    expect(types(game.all(0.5, { ann: { move: { x: 0, z: 1 } } }))).not.toContain('goal');
    expect(game.match.state.score).toEqual({ blue: 0, red: 0 });
    expect(game.ann.position.z).toBeGreaterThan(from + 1);
  });

  it('has a half-time, after which the other team starts', () => {
    const game = versus({ halves: 2, secondsPerHalf: 5, draw: 'none' });
    toWhistle(game);
    expect(only(game.all(5.05), 'whistle')).toMatchObject([{ why: 'half-time' }]);
    expect(clockOf(game)).toMatchObject({ phase: 'kick-off', half: 2, seconds: 5 });
    expect(game.ball.holder).toBe('bo');
    toWhistle(game);
    expect(types(game.all(5.1))).toContain('over');
  });
});

describe('a draw', () => {
  it('goes on with the ball for the team that did not start the match', () => {
    const game = versus({ secondsPerHalf: 5 });
    expect(game.ball.holder).toBe('ann');
    toWhistle(game);
    game.all(5.05);
    expect(clockOf(game).golden).toBe(true);
    expect(game.ball.holder).toBe('bo');
  });

  it('goes on until somebody scores', () => {
    const game = versus({ secondsPerHalf: 5 });
    toWhistle(game);
    expect(only(game.all(5.05), 'whistle')).toMatchObject([{ why: 'golden-goal' }]);
    expect(clockOf(game)).toMatchObject({ golden: true, seconds: 0 });
    toWhistle(game);
    const from = clockOf(game).seconds;
    game.all(20);
    expect(clockOf(game)).toMatchObject({ phase: 'play' });
    expect(clockOf(game).seconds - from).toBeCloseTo(20);
    letIn(game, 'left');
    expect(only(game.all(4), 'over')).toEqual([{ type: 'over', winner: 'red' }]);
  });

  it('keeps the score of both halves, and the next one is added to it', () => {
    setCfg('game.match.scoredSeconds', 0.2);
    const game = versus({ halves: 2, secondsPerHalf: 8 });
    const untilGone = () => { while (clockOf(game).seconds > 0.5) game.all(STEP); };
    toWhistle(game);
    letIn(game, 'right');
    untilGone();
    expect(only(game.all(1), 'whistle')).toMatchObject([{ why: 'half-time' }]);
    expect(game.match.state.score).toEqual({ blue: 1, red: 0 });
    toWhistle(game);
    letIn(game, 'left');
    untilGone();
    expect(only(game.all(1), 'whistle')).toMatchObject([{ why: 'golden-goal' }]);
    expect(game.match.state.score).toEqual({ blue: 1, red: 1 });
    toWhistle(game);
    letIn(game, 'left');
    expect(only(game.all(1), 'over')).toEqual([{ type: 'over', winner: 'red' }]);
    expect(game.match.state.score).toEqual({ blue: 1, red: 2 });
  });
});

it('first to a target ends on the score that gets there, with no clock at all', () => {
  setCfg('game.match.scoredSeconds', 0.2);
  const game = versus({ secondsPerHalf: 0, targetScore: 2, draw: 'none' });
  toWhistle(game);
  letIn(game);
  expect(types(game.all(2))).not.toContain('over');
  letIn(game);
  expect(only(game.all(2), 'over')).toMatchObject([{ winner: 'blue' }]);
});

it('practice has no clock, and never stops anybody', () => {
  const game = versus();
  expect(game.match.state.clock).toBeNull();
  game.all(0.2, { ann: { move: { x: 1, z: 0 } } });
  expect(game.ann.velocity.x).toBeGreaterThan(3);
});
