import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { only, practice, put, versus, withBall } from './practice.ts';

const STEP = 1 / 60;
const right = { move: { x: 1, z: 0 } };
const fast = { ...right, run: true };
const { runSpeed, sprintSpeed, chaseBoost } = cfg('game.player');

afterEach(resetCfg);

/** Ann with nobody and nothing near her. The ball is behind her. */
function alone() {
  const game = practice();
  put(game, -7, 3, 'right');
  return game;
}

/** Her speed at every step while this goes on. */
const speeds = (game: ReturnType<typeof practice>, time: number, command: typeof right & { run?: boolean }) =>
  Array.from({ length: Math.round(time * 60) }, () => {
    game.play(STEP, command);
    // A long pitch, so that no wall stops her.
    if (game.ann.position.x > 6) game.ann.position.x = -7;
    return Math.hypot(game.ann.velocity.x, game.ann.velocity.z);
  });

describe('holding run', () => {
  it('takes her to the faster speed without a jump, and back to the usual one', () => {
    const game = alone();
    game.play(0.3, right);
    const up = speeds(game, 0.5, fast);
    expect(up.at(-1)).toBeCloseTo(sprintSpeed);
    const down = speeds(game, 0.5, right);
    expect(down.at(-1)).toBeCloseTo(runSpeed);
    const all = [runSpeed, ...up, ...down];
    for (const [i, speed] of all.entries()) expect(Math.abs(speed - (all[i - 1] ?? speed))).toBeLessThan((sprintSpeed - runSpeed) / 5);
  });

  it('gains less with the ball at her feet', () => {
    const game = practice();
    withBall(game, -7, 0, 'right');
    game.play(0.6, fast);
    expect(game.ann.ball).not.toBeNull();
    expect(game.ann.velocity.x).toBeGreaterThan(runSpeed + 0.5);
    expect(game.ann.velocity.x).toBeLessThan(sprintSpeed - 0.5);
  });

  it('lasts as long as the setting says, and then she only runs as usual, without a stutter', () => {
    const game = alone();
    const { seconds, refillSeconds, easeSeconds } = cfg('game.sprint');
    const all = speeds(game, seconds + refillSeconds - 0.1, fast);
    const last = all.map((speed) => speed > sprintSpeed - 0.1).lastIndexOf(true);
    expect(last / 60).toBeCloseTo(seconds, 0);
    const after = all.slice(last + 1 + Math.ceil(easeSeconds * 60) + 1);
    expect(after.length).toBeGreaterThan(60);
    for (const speed of after) expect(speed).toBeCloseTo(runSpeed, 5);
  });

  it('comes back by itself once it is full, if she never lets go', () => {
    const { seconds, refillSeconds } = cfg('game.sprint');
    const game = alone();
    speeds(game, seconds + refillSeconds, fast);
    expect(speeds(game, 0.6, fast).at(-1)).toBeCloseTo(sprintSpeed);
  });

  it('can be used again after letting go, for as much as there is', () => {
    const game = alone();
    speeds(game, cfg('game.sprint.seconds') + 0.2, fast);
    speeds(game, 1, right);
    expect(game.ann.energy).toBeCloseTo(1.2 / cfg('game.sprint.refillSeconds'), 1);
    expect(Math.max(...speeds(game, 0.3, fast))).toBeCloseTo(sprintSpeed);
  });

  it('uses nothing up while she stands still', () => {
    const game = alone();
    game.play(1, { run: true });
    expect(game.ann).toMatchObject({ energy: 1, sprinting: false });
  });

  it('uses nothing up while something holds her back', () => {
    const game = alone();
    put(game, 8.3, 4, 'right');
    game.play(1, right);
    expect(Math.hypot(game.ann.velocity.x, game.ann.velocity.z)).toBeLessThan(0.1);
    game.play(1, fast);
    expect(game.ann).toMatchObject({ energy: 1, sprinting: false });
  });

  it('says so once when it begins', () => {
    const game = alone();
    const began = [...game.play(0.5, fast), ...game.play(0.5, right), ...game.play(0.5, fast)];
    expect(only(began, 'sprint')).toMatchObject([{ player: 'ann' }, { player: 'ann' }]);
  });
});

describe('running faster in a match', () => {
  it('after somebody with the ball is as fast as the setting and no faster, whatever the chase adds', () => {
    const game = versus();
    withBall(game, 0, 0, 'right');
    Object.assign(game.bo.position, { x: 8, z: 4 });
    const chasing = (run: boolean) => {
      let most = 0;
      Object.assign(game.bo.position, { x: 8, z: 4 });
      for (let i = 0; i < 50; i++) {
        game.all(STEP, { bo: { move: { x: -1, z: 0 }, run } });
        most = Math.max(most, -game.bo.velocity.x);
      }
      return most;
    };
    expect(chasing(false)).toBeCloseTo(runSpeed * chaseBoost);
    expect(chasing(true)).toBeCloseTo(sprintSpeed);
    setCfg('game.player.chaseBoost', 1.4);
    expect(chasing(true)).toBeCloseTo(runSpeed * 1.4);
  });

  it('is the same for both teams, step for step', () => {
    const { all, ann, bo } = versus();
    Object.assign(ann.position, { x: -4, z: -4 });
    Object.assign(bo.position, { x: -4, z: 4 });
    for (let i = 0; i < 400; i++) {
      // To and fro, with the button let go now and then.
      const command = { move: { x: Math.floor(i / 60) % 2 ? -1 : 1, z: 0 }, run: i % 170 < 150 };
      all(STEP, { ann: command, bo: command });
      expect(bo.energy).toBe(ann.energy);
      expect(bo.velocity.x).toBe(ann.velocity.x);
    }
    expect(ann.energy).toBeLessThan(1);
  });

  it('is not for somebody who stumbles or is in the middle of a tackle', () => {
    const game = versus();
    withBall(game, 0, 0, 'right');
    Object.assign(game.bo.position, { x: 1.4, z: 0 });
    const seen = new Set<string>();
    for (let i = 0; i < 60; i++) {
      game.all(STEP, { bo: { move: { x: -1, z: 0 }, run: true, pass: i < 3 }, ann: fast });
      for (const { action, sprinting } of [game.ann, game.bo]) if (action === 'stumble' || action === 'tackle') seen.add(`${action} ${sprinting}`);
    }
    expect([...seen].sort()).toEqual(['stumble false', 'tackle false']);
  });

  it('uses up only the energy of whoever does it', () => {
    const { all, ann, bo } = versus();
    all(1, { ann: fast });
    expect(ann.energy).toBeLessThan(0.6);
    expect(bo.energy).toBe(1);
  });

  it('is not for a keeper by their own goal, who would then stop everything', () => {
    const { all, kim } = versus();
    all(0.3, { kim: { move: { x: 0, z: 1 }, run: true } });
    expect(kim).toMatchObject({ energy: 1, sprinting: false });
    kim.position.x = 0;
    all(0.3, { kim: { move: { x: 0, z: 1 }, run: true } });
    expect(kim.sprinting).toBe(true);
  });

  it('is full again at every kick-off', () => {
    // Slow to wear off, so that a rush carried over the kick-off would show.
    setCfg('game.sprint.easeSeconds', 1);
    const { all, ann, match } = versus({});
    all(cfg('game.match.firstKickOffSeconds') + 1, { ann: { move: { x: -1, z: 0 }, run: true } });
    expect(ann.energy).toBeLessThan(1);
    match.state.clock!.phase = 'scored';
    match.state.clock!.phaseTime = cfg('game.match.scoredSeconds');
    all(0.1);
    expect(match.state.clock!.phase).toBe('kick-off');
    expect(ann.energy).toBe(1);
    // And nobody is still in a rush from before it.
    all(cfg('game.match.kickOffSeconds') - 0.1);
    let most = 0;
    for (let i = 0; i < 40; i++) {
      all(STEP, { ann: { move: { x: 0, z: 1 } } });
      most = Math.max(most, Math.hypot(ann.velocity.x, ann.velocity.z));
    }
    expect(match.state.clock!.phase).toBe('play');
    expect(most).toBeLessThan(runSpeed + 0.01);
  });
});
