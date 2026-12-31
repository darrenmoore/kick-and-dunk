import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import type { Command } from '../../src/simulation/types.ts';
import { only, plainArena, types, versus } from './practice.ts';

const STEP = 1 / 60;
const { length } = plainArena().pitch;
const STILL = { x: 0, z: 0 };

afterEach(resetCfg);

/** Kim, Ann's keeper, has the ball in her hands by their own goal on the left, and Bo and Lee are far away. */
function keeperHasIt(ann: { x: number; z: number }, helped: readonly string[] = ['ann']) {
  const game = versus(null, { helped });
  Object.assign(game.bo.position, { x: length / 2 - 1, z: -4 });
  Object.assign(game.kim.position, { x: -length / 2 + 0.8, z: 0 });
  Object.assign(game.ann.position, { x: 0, z: 4 });
  Object.assign(game.ball.position, { x: -length / 2 + 1, y: 0.2, z: 0 });
  for (let i = 0; i < 60 && game.ball.holder !== 'kim'; i++) game.play(STEP);
  expect(game.ball).toMatchObject({ holder: 'kim', held: 'hands' });
  Object.assign(game.ann.position, { ...ann, y: 0 });
  return game;
}

/** Kim throws it to Ann, who goes on steering like this. The seconds until Ann has it, or null. */
function throwTo(game: ReturnType<typeof keeperHasIt>, steer: (seconds: number) => Command['move'], most = 3): number | null {
  const command = (move: Command['move']) => ({ move, pass: false, shoot: false, special: false, run: false });
  for (let i = 0; i < 20; i++) game.match.step({ ann: command(steer(0)) });
  // Kim looks at where Ann is by now.
  const kim = { move: { x: game.ann.position.x - game.kim.position.x, z: game.ann.position.z - game.kim.position.z }, shoot: false, special: false, run: false };
  const thrown = game.match.step({ ann: command(steer(0)), kim: { ...kim, pass: true } });
  expect(game.ball.holder).toBeNull();
  expect(types(thrown)).toContain('throw');
  for (let time = STEP; time < most; time += STEP) {
    game.match.step({ ann: command(steer(time)) });
    if (game.ball.holder === 'ann') return time;
  }
  return null;
}

const WAYS = [{ x: 1, z: 0 }, { x: 0.7, z: 0.7 }, { x: 0, z: 1 }, { x: 0, z: -1 }, { x: -1, z: 0 }, STILL];
/** One to two and a half metres from Kim. */
const NEAR = [{ x: -7, z: 0 }, { x: -7, z: 1.2 }, { x: -6.2, z: -1 }, { x: -7.6, z: -1.8 }];
const PLACES = [{ x: -5, z: 0 }, { x: -3, z: -2 }, { x: -1, z: 2 }, { x: 0, z: 0 }];

describe('a throw from her keeper', () => {
  // A rolled one is in hands.test.ts.
  beforeEach(() => setCfg('game.keeper.rolls', 0));

  it('gets to her while she goes on running, whichever way', () => {
    const got = PLACES.flatMap((at) => WAYS.map((way) => throwTo(keeperHasIt(at), () => way)));
    expect(got.filter((seconds) => seconds !== null).length / got.length).toBeGreaterThanOrEqual(0.95);
    expect(Math.max(...got.map((seconds) => seconds ?? 0))).toBeLessThan(2);
  });

  it('did not always do so without help', () => {
    const missed = PLACES.flatMap((at) => WAYS.map((way) => throwTo(keeperHasIt(at, []), () => way))).filter((seconds) => seconds === null);
    expect(missed.length).toBeGreaterThan(3);
  });

  it('is a soft one when she is close: she gets it at once whatever she does next, and is not sent across the pitch', () => {
    const throws = NEAR.flatMap((at) => WAYS.flatMap((way) => WAYS.map((then) => {
      const game = keeperHasIt(at);
      let [jump, was] = [0, undefined as { x: number; z: number } | undefined];
      const got = throwTo(game, (seconds) => {
        const now = game.match.state.meeting.ann;
        if (now && was) jump = Math.max(jump, Math.hypot(now.x - was.x, now.z - was.z));
        was = now && { x: now.x, z: now.z };
        return seconds < 0.15 ? way : then;
      });
      return { at, way, then, got, jump };
    })));
    expect(throws.filter(({ got }) => got === null || got > 1.2)).toEqual([]);
    expect(Math.max(...throws.map(({ jump }) => jump))).toBeLessThan(1.5);
  });

  it('is no longer hers to run after once it has gone past her', () => {
    const game = keeperHasIt({ x: -3, z: 0 });
    // She is held back, so that it goes by.
    throwTo(game, () => STILL, 0.1);
    let helped = 0;
    for (let i = 0; i < 180 && game.ball.holder === null; i++) {
      Object.assign(game.ann.position, { x: -3, z: 1.5 });
      game.match.step({});
      if (game.match.state.meeting.ann) helped = i / 60;
    }
    expect(helped).toBeLessThan(1.2);
  });

  it('gets to her when she stops as it is thrown, or lets go of everything', () => {
    for (const at of PLACES) expect(throwTo(keeperHasIt(at), (seconds) => (seconds < 0.1 ? { x: 1, z: 0 } : STILL)), JSON.stringify(at)).not.toBeNull();
  });

  it('is left alone as soon as she clearly steers away from it', () => {
    const game = keeperHasIt({ x: -2, z: 0 });
    const away = { x: 0, z: 1 };
    // She stood still, so this is something new and not only running on.
    expect(throwTo(game, (seconds) => (seconds > 0.1 ? { x: 1, z: 0 } : STILL), 0.3)).toBeNull();
    expect(game.match.state.meeting.ann).toBeUndefined();
    const from = game.ann.position.z;
    game.play(0.4, { move: away });
    expect(game.ann.position.z - from).toBeGreaterThan(1);
  });

  it('never makes her faster than she can run', () => {
    const game = keeperHasIt({ x: -4, z: -3 });
    let fastest = 0;
    throwTo(game, () => {
      fastest = Math.max(fastest, Math.hypot(game.ann.velocity.x, game.ann.velocity.z));
      return STILL;
    });
    expect(fastest).toBeGreaterThan(1);
    expect(fastest).toBeLessThanOrEqual(cfg('game.player.runSpeed') * 1.01);
  });

  it('is not a reason to lunge past it when she presses pass too soon', () => {
    const game = keeperHasIt({ x: -3, z: 0 });
    throwTo(game, () => STILL, 0.1);
    expect(game.ball.holder).toBeNull();
    game.play(STEP, { pass: true });
    game.play(STEP);
    expect(game.ann.action).not.toBe('tackle');
  });

  it('shows where to meet it, and no longer once she has it', () => {
    const game = keeperHasIt({ x: 0, z: 0 });
    throwTo(game, () => STILL, 0.2);
    expect(game.match.state.meeting.ann).toMatchObject({ x: expect.any(Number), seconds: expect.any(Number) });
    for (let i = 0; i < 180 && game.ball.holder !== 'ann'; i++) game.play(STEP);
    game.play(STEP);
    expect(game.match.state.meeting).toEqual({});
  });

  it('is nothing for the computer', () => {
    const game = keeperHasIt({ x: 0, z: 0 }, ['bo']);
    throwTo(game, () => STILL, 0.2);
    expect(game.match.state.meeting).toEqual({});
  });
});

describe('a loose ball that is for nobody', () => {
  /** She runs along beside a ball that lies still, and this is how far she has come towards it. */
  function passesBy(helped: readonly string[], move = { x: 1, z: 0 }) {
    const game = versus(null, { helped });
    for (const other of [game.bo, game.lee, game.kim]) Object.assign(other.position, { x: length / 2 - 1, z: 4 });
    Object.assign(game.ball.position, { x: 1, y: cfg('game.ball.radius'), z: 1.2 });
    Object.assign(game.ann.position, { x: -1.4, z: 0 });
    game.play(0.6, { move });
    return game;
  }

  it('pulls her a little towards it when she runs past close by', () => {
    expect(passesBy(['ann']).ball.holder).toBe('ann');
    expect(passesBy([]).ball.holder).toBeNull();
  });

  it('does not when she runs somewhere else or stands still', () => {
    expect(passesBy(['ann'], { x: 0, z: -1 }).ann.position.x).toBeCloseTo(-1.4, 5);
    expect(passesBy(['ann'], STILL).ann.position).toMatchObject({ x: -1.4, z: 0 });
  });
});

describe('a kick-off', () => {
  /** Bo runs at whoever has the ball and tackles again and again. When it worked, in seconds after the whistle. */
  function tackledAfter(): number | undefined {
    const game = versus({});
    let whistle: number | undefined;
    for (let i = 0; i < 600; i++) {
      const move = { x: game.ann.position.x - game.bo.position.x, z: game.ann.position.z - game.bo.position.z };
      const events = game.match.step({ bo: { move, pass: i % 4 < 2, shoot: false, special: false, run: true } });
      if (types(events).includes('whistle')) whistle ??= i;
      if (only(events, 'tackle').some(({ from }) => from === 'ann')) return (i - (whistle ?? 0)) * STEP;
    }
    return undefined;
  }

  it('leaves whoever has the ball a moment before anybody can take it', () => {
    expect(tackledAfter()).toBeGreaterThanOrEqual(cfg('game.tackle.kickOffSafe'));
    setCfg('game.tackle.kickOffSafe', 0);
    expect(tackledAfter()).toBeLessThan(1);
  });
});
