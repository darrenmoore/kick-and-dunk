import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { only, types, versus, withBall } from './practice.ts';

const STEP = 1 / 60;
const Z = { pass: true };

afterEach(resetCfg);

/** Ann in midfield, facing right with the ball, and Bo in front of her or somewhere else. */
function meeting(boX = 1.6, held: 'feet' | 'hands' = 'feet') {
  const game = versus();
  withBall(game, 0, 0, 'right', held);
  Object.assign(game.bo.position, { x: boX, z: 0 });
  game.bo.facing = -Math.PI / 2;
  return game;
}

describe('a tackle', () => {
  it.each(['feet', 'hands'] as const)('gets the ball away from somebody who has it in their %s, and trips them', (held) => {
    const { all, ann, ball } = meeting(1.6, held);
    const events = all(0.35, { bo: Z });
    expect(only(events, 'tackle')).toMatchObject([{ player: 'bo', from: 'ann' }]);
    expect(only(events, 'stumble')).toMatchObject([{ player: 'ann' }]);
    expect(ann.ball).toBeNull();
    expect(ball.holder).not.toBe('ann');
  });

  it('starts on the very next step, and with nobody near it is a miss that is soon over', () => {
    const { all, bo } = meeting(5);
    all(STEP, { bo: Z });
    expect(bo.action).toBe('tackle');
    expect(only(all(0.4), 'tackle')).toMatchObject([{ player: 'bo', from: null }]);
    all(0.1);
    const before = bo.position.x;
    all(0.4, { bo: { move: { x: 1, z: 0 } } });
    expect(bo.position.x).toBeGreaterThan(before + 1.5);
  });

  it('leans towards whoever has the ball, but does not turn right round to them', () => {
    const tackles = (['camera', 'away'] as const).map((facing) => {
      const { all, bo } = meeting();
      bo.facing = facing === 'camera' ? 0 : Math.PI / 2;
      return only(all(0.4, { bo: Z }), 'tackle').map(({ from }) => from);
    });
    expect(tackles).toEqual([['ann'], [null]]);
  });

  it('lets a shot in the same step get away', () => {
    const { all, bo, ann } = meeting(1.2);
    all(STEP, { ann: { shoot: true }, bo: {} });
    Object.assign(bo.position, { x: ann.position.x + 0.8, z: 0 });
    const events = all(STEP, { bo: Z });
    expect(types(events)).toContain('kick');
    expect(only(events, 'tackle').filter(({ from }) => from)).toEqual([]);
  });

  it('stops a shot that is still being charged', () => {
    const { all, ann } = meeting();
    all(0.1, { ann: { shoot: true } });
    const events = all(0.4, { ann: { shoot: true }, bo: Z });
    expect(types(events)).toContain('stumble');
    expect(types(events)).not.toContain('kick');
    expect(ann.charge).toBe(0);
  });

  it('leaves the one who was tackled alone for a moment', () => {
    setCfg('game.tackle.keepShare', 1);
    const { all, ann, bo, ball } = meeting();
    all(0.35, { bo: Z });
    expect(bo.ball).not.toBeNull();
    const { safeSeconds, againSeconds } = cfg('game.tackle');
    /** Ann has it again, Bo is right in front of her, and he goes for it. */
    const tackleAgain = () => {
      bo.ball = null;
      Object.assign(ann.position, { x: 0, z: 0 });
      Object.assign(ann, { facing: Math.PI / 2, ball: ball.id });
      Object.assign(ball, { held: 'feet', holder: 'ann', position: { x: cfg('game.ball.dribble.ahead'), y: cfg('game.ball.radius'), z: 0 } });
      Object.assign(bo.position, { x: 1.2, z: 0 });
      bo.facing = -Math.PI / 2;
      return only(all(0.4, { bo: Z }), 'tackle').map(({ from }) => from);
    };
    all(againSeconds);
    expect(tackleAgain()).toEqual([null]);
    expect(ann.ball).not.toBeNull();
    all(safeSeconds);
    expect(tackleAgain()).toEqual(['ann']);
  });

  it('leaves the one who won the ball alone for a moment too', () => {
    setCfg('game.tackle.keepShare', 1);
    const { all, ann, bo } = meeting();
    all(0.35, { bo: Z });
    all(cfg('game.player.actionSeconds.stumble') + 0.1);
    const goForIt = () => {
      Object.assign(ann.position, { x: bo.position.x - 1.2, z: bo.position.z });
      ann.facing = Math.PI / 2;
      return only(all(0.4, { ann: Z }), 'tackle').map(({ from }) => from);
    };
    expect(goForIt()).toEqual([null]);
    expect(bo.ball).not.toBeNull();
    all(cfg('game.tackle.safeSeconds'));
    expect(goForIt()).toEqual(['bo']);
  });

  it('cannot be done again at once, however fast the button is pressed', () => {
    const { all, bo } = meeting(5);
    // Away from the ball, or he would win it and have nothing left to tackle.
    bo.facing = Math.PI / 2;
    const actions = Array.from({ length: 240 }, (_, step) => {
      all(STEP, { bo: step % 2 ? {} : Z });
      return bo.action;
    });
    const starts = actions.flatMap((action, step) => (action === 'tackle' && actions[step - 1] !== 'tackle' ? [step * STEP] : []));
    expect(starts.length).toBeGreaterThan(2);
    const waits = starts.slice(1).map((at, i) => at - starts[i]!);
    for (const wait of waits) expect(wait).toBeGreaterThan(cfg('game.tackle.againSeconds') - 2 * STEP);
  });

  it('is not possible while stumbling, and the stumble is short', () => {
    const { all, ann } = meeting();
    all(0.35, { bo: Z });
    expect(ann.action).toBe('stumble');
    all(cfg('game.player.actionSeconds.stumble'));
    expect(ann.action).toBe('run');
  });

  it('takes nothing out of the hands of a keeper by their own goal', () => {
    const { all, kim, ball, bo } = versus();
    Object.assign(ball.position, { ...kim.position });
    all(0.1);
    expect(ball).toMatchObject({ held: 'hands', holder: 'kim' });
    Object.assign(bo.position, { x: kim.position.x + 1.4, z: 0 });
    bo.facing = -Math.PI / 2;
    expect(only(all(0.5, { bo: Z }), 'tackle')).toMatchObject([{ from: null }]);
    expect(ball.holder).toBe('kim');
  });
});

describe('nobody is tackled over and over', () => {
  /** For half a minute everybody in red goes for Ann, pressing as fast as anybody can. Whenever she has lost the ball she gets it back at once. */
  function hunted(hunters: readonly ('bo' | 'lee')[]) {
    const game = versus();
    withBall(game, 0, 0, 'right');
    const { all, ann, ball } = game;
    const at: number[] = [];
    let down = 0;
    const steps = Math.round(30 / STEP);
    for (let step = 0; step < steps; step++) {
      if (ann.ball === null && ann.action === 'run') {
        for (const player of game.match.state.players) player.ball = null;
        Object.assign(ann, { ball: ball.id });
        Object.assign(ball, { held: 'feet', holder: 'ann', position: { x: ann.position.x, y: cfg('game.ball.radius'), z: ann.position.z } });
      }
      const commands = Object.fromEntries(hunters.map((id) => {
        const { position } = game[id];
        const away = { x: ann.position.x - position.x, z: ann.position.z - position.z };
        const far = Math.hypot(away.x, away.z) || 1;
        return [id, { move: { x: away.x / far, z: away.z / far }, pass: step % 2 === 0 }];
      }));
      if (only(all(STEP, commands), 'tackle').some(({ from }) => from === 'ann')) at.push(step * STEP);
      if (ann.action === 'stumble') down += STEP;
    }
    return { at, down };
  }

  it.each([[['bo']], [['bo', 'lee']]] as const)('by %s', (hunters) => {
    const { at, down } = hunted(hunters);
    // They do get her, or this would say nothing.
    expect(at.length).toBeGreaterThan(3);
    const waits = at.slice(1).map((time, i) => time - at[i]!);
    // Longer than she lies down, so she always has time to do something with the ball.
    expect(Math.min(...waits)).toBeGreaterThan(cfg('game.tackle.safeSeconds') - 2 * STEP);
    expect(down / 30).toBeLessThan(0.3);
  });
});

it('is possible, because whoever is after the ball runs a little faster than whoever has it', () => {
  const right = { move: { x: 1, z: 0 } };
  const { all, ann, bo, kim } = meeting(-3);
  all(0.5, { ann: right, bo: right, kim: right });
  const boost = cfg('game.player.chaseBoost');
  expect(boost).toBeGreaterThan(1);
  expect(bo.velocity.x).toBeCloseTo(cfg('game.player.runSpeed') * boost);
  expect(ann.velocity.x).toBeCloseTo(cfg('game.player.runSpeed'));
  // Her own keeper is not after it.
  expect(kim.velocity.x).toBeCloseTo(cfg('game.player.runSpeed'));
});
