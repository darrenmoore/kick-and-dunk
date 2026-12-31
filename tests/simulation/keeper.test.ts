import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg, setCfg } from '../../src/content/config.ts';
import { only, plainArena, types, versus } from './practice.ts';

const { goal, hoop } = plainArena();
const X = { shoot: true };

afterEach(resetCfg);

/** A ball on its way to Kim's goal, on the left, last touched by Bo. Ann and Bo are out of the way. */
function shotAt(z: number, speed: number, y = 0.8) {
  const game = versus();
  Object.assign(game.ann.position, { x: 6, z: 4 });
  Object.assign(game.bo.position, { x: 6, z: -4 });
  Object.assign(game.ball, { position: { x: -3, y, z }, velocity: { x: -speed, y: 1, z: 0 }, lastTouch: 'bo' });
  return game;
}

/** The ball already in Kim's hands. */
function caught() {
  const game = shotAt(0, 8);
  game.all(1);
  expect(game.ball.holder).toBe('kim');
  return game;
}

describe('a keeper', () => {
  it('holds an ordinary shot that comes straight at them', () => {
    const { all, ball } = shotAt(0, 14);
    const events = all(0.6);
    expect(only(events, 'save')).toMatchObject([{ player: 'kim' }]);
    expect(types(events)).not.toContain('goal');
    expect(ball).toMatchObject({ held: 'hands', holder: 'kim' });
  });

  it('knocks a hard one away from the goal', () => {
    const { all, ball } = shotAt(0.2, cfg('game.ball.shotSpeedMax'));
    expect(only(all(0.35), 'save')).toHaveLength(1);
    expect(ball.held).toBe('free');
    expect(ball.velocity.x).toBeGreaterThan(0);
  });

  it('has to dive for one that is out of reach', () => {
    const [stood, dived] = [{}, X].map((command) => types(shotAt(1.2, 14).all(0.8, { kim: command })));
    expect(stood).toContain('goal');
    expect(dived).toEqual(expect.arrayContaining(['dive', 'save']));
    expect(dived).not.toContain('goal');
  });

  it('keeps hold of what a dive catches, even with X pressed again and again', () => {
    const { all, ball } = shotAt(1.2, 14);
    for (let i = 0; i < 12; i++) all(1 / 60, { kim: i % 2 ? {} : X });
    all(0.3);
    expect(ball.holder).toBe('kim');
  });

  it('jumps instead of diving when nothing is coming', () => {
    const { all, ball } = versus();
    Object.assign(ball.position, { x: 6, y: 0.18, z: 4 });
    expect(types(all(1 / 60, { kim: X }))).toContain('jump');
  });

  it('takes a ball dribbled right up to them, but not outside their own area', () => {
    const dribble = (x: number) => {
      const { all, ball, bo, kim } = versus();
      Object.assign(kim.position, { x, z: 0 });
      Object.assign(bo.position, { x: x + 2, z: 0 });
      Object.assign(ball.position, { x: x + 1.7, y: 0.18, z: 0 });
      all(0.5, { bo: { move: { x: -1, z: 0 } } });
      return ball.holder;
    };
    expect(dribble(-8)).toBe('kim');
    expect(dribble(0)).toBe('bo');
  });

  it('is an ordinary player at the other end', () => {
    const { all, ball, kim } = versus();
    Object.assign(kim.position, { x: 6, z: 2 });
    Object.assign(ball.position, { x: 6.5, y: 0.18, z: 2 });
    all(0.1);
    expect(ball).toMatchObject({ held: 'feet', holder: 'kim' });
  });

  it('throws it to a teammate with Z', () => {
    setCfg('game.keeper.rolls', 0);
    const { all, ann, ball } = caught();
    Object.assign(ann.position, { x: -3, z: 2 });
    const events = all(1.2, { kim: { pass: true } });
    expect(types(events)).toContain('throw');
    expect(ball.holder).toBe('ann');
  });

  it.each(['pass', 'shoot'] as const)('never sends it into their own goal with %s, even facing it with a teammate there', (button) => {
    const { all, ann, kim, ball } = caught();
    Object.assign(ann.position, { x: kim.position.x - 0.8, z: 0.5 });
    const events = all(0.8, { kim: { move: { x: -1, z: 0 }, [button]: true } });
    expect(types(events)).not.toContain('goal');
    expect(ball.position.x).toBeGreaterThan(-6);
  });

  it.each([[1], [-1]])('gives it to a teammate right beside them, and never into their own goal', (side) => {
    const { all, ann, ball, kim } = caught();
    Object.assign(ann.position, { x: kim.position.x - 0.4, z: kim.position.z + side });
    const events = [...all(1 / 60, { kim: { pass: true, move: { x: 0, z: side } } }), ...all(1)];
    expect(types(events)).not.toContain('goal');
    expect(ball.holder).toBe('ann');
  });

  it('kicks it over whoever stands in front of them, and far, with X', () => {
    const { all, ball, bo, kim } = caught();
    Object.assign(bo.position, { x: kim.position.x + 0.8, z: 0 });
    expect(types(all(0.7, { kim: X }))).toContain('kick');
    expect(ball.holder).not.toBe('bo');
    expect(ball.position.x).toBeGreaterThan(-1.5);
  });

  it('lets go by themselves after a few seconds', () => {
    const { all, ball } = caught();
    all(cfg('game.keeper.holdSeconds') + 0.1);
    expect(ball.holder).not.toBe('kim');
  });

  it('can jump to catch a throw at the hoop', () => {
    const { all, ball, kim } = versus();
    Object.assign(kim.position, { x: -(9 - hoop.reach), z: 0 });
    Object.assign(ball, { position: { x: -(9 - hoop.reach), y: hoop.height + 1.5, z: 0 }, velocity: { x: 0, y: 0, z: 0 } });
    const events = [...all(0.12), ...all(0.5, { kim: X })];
    expect(types(events)).not.toContain('hoop');
    expect(ball.holder).toBe('kim');
  });
});

it('leaves a goal that is wider than a keeper can guard standing still', () => {
  expect(cfg('game.keeper.reach')).toBeLessThan(goal.width / 2);
});
