import { describe, expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { only, plainArena, practice, types, versus, withBall } from './practice.ts';

const FULL = cfg('game.ball.shotChargeSeconds');
const GREEN = FULL * cfg('game.shot.best.at');
const TOO_LONG = FULL * 1.2;
const { length } = plainArena().pitch;
/** Hardly pushed, so that she looks at the hoop and stays where she is. */
const AIM = { x: 0.02, z: 0 };

/** Ann on her own, this far from the right hoop with the ball in her hands, and what happens when she holds Shoot for this long. */
function throwFrom(metres: number, held: number, seed = 1, moves: readonly string[] = []) {
  const game = practice({ seed, moves: { blue: moves } });
  withBall(game, length / 2 - metres, 0, 'right', 'hands');
  const holding = game.play(held, { shoot: true, move: AIM });
  return { game, holding, after: game.play(2.5, { move: AIM }) };
}

describe('Shoot with the ball in the hands', () => {
  it('is surer in the green than a tap from far away, but not sure, and worse than a tap when she holds it too long', () => {
    const share = (metres: number, held: number) =>
      Array.from({ length: 60 }, (_, i) => only(throwFrom(metres, held, i + 1).after, 'hoop').length).reduce((sum, one) => sum + one) / 60;
    const [tap, green, wild] = [share(8, 0.05), share(8, GREEN), share(8, TOO_LONG)];
    expect(green).toBeGreaterThan(tap + 0.2);
    expect(green).toBeLessThan(0.95);
    expect(wild).toBeLessThan(tap);
    // Close by a tap is enough, as it always was.
    expect(share(5, 0.05)).toBe(1);
  }, 30_000);

  it('does not throw before she lets go, and then says how she did', () => {
    for (const [held, timing] of [[0.05, undefined], [GREEN, 'perfect'], [TOO_LONG, 'wild']] as const) {
      const { holding, after } = throwFrom(6, held);
      expect(types(holding)).not.toContain('throw');
      expect(only(after, 'throw')).toMatchObject([timing ? { timing } : {}]);
      expect(only(after, 'throw')[0]?.timing).toBe(timing);
    }
  });

  it('starts a jump shot as she lets go, and the bar still counts for it', () => {
    const { holding, after } = throwFrom(6, GREEN, 1, ['jump-shot']);
    expect(types(holding)).not.toContain('move');
    expect(only(after, 'throw')).toMatchObject([{ move: 'jump-shot', timing: 'perfect' }]);
  });

  it('still dunks at one press', () => {
    const { holding } = throwFrom(1.5, 0.05, 1, ['jump-shot', 'slam-dunk']);
    expect(only(holding, 'move')).toMatchObject([{ move: 'slam-dunk', stage: 'start' }]);
  });

  it('does not dunk when she holds on and walks up to the hoop', () => {
    const game = practice({ moves: { blue: ['slam-dunk', 'jump-shot'] } });
    withBall(game, length / 2 - 4.5, 0, 'right', 'hands');
    const right = { x: 1, z: 0 };
    for (let i = 0; i < 180 && game.ann.can.shoot !== 'slam-dunk'; i++) game.play(1 / 60, { shoot: true, move: right });
    expect(game.ann.can.shoot).toBe('slam-dunk');
    expect(only(game.play(0.5, { move: right }), 'move')).toMatchObject([{ move: 'jump-shot' }, {}]);
  });

  it('makes her walk slowly, and she cannot hold it for ever', () => {
    const run = (shoot: boolean) => {
      const game = practice();
      withBall(game, -4, 0, 'right', 'hands');
      const from = game.ann.position.x;
      game.play(0.8, { shoot, move: { x: 1, z: 0 } });
      return game.ann.position.x - from;
    };
    expect(run(true)).toBeLessThan(run(false) * 0.75);
    const { holding } = throwFrom(6, cfg('game.player.carrySeconds') + 0.2);
    expect(only(holding, 'throw')).toMatchObject([{ timing: 'wild' }]);
  });

  it('can be taken away while she holds it, and nothing is thrown', () => {
    const game = versus();
    game.play(3);
    Object.assign(game.ann.position, { x: 0, z: 0 });
    Object.assign(game.bo.position, { x: 1.2, z: 0 });
    Object.assign(game.ball, { holder: 'ann', held: 'hands' });
    game.ann.ball = game.ball.id;
    const events = [
      ...game.all(0.3, { ann: { shoot: true, move: AIM } }),
      ...game.all(0.1, { ann: { shoot: true, move: AIM }, bo: { pass: true, move: { x: -1, z: 0 } } }),
      ...game.all(0.4, { ann: { shoot: true, move: AIM } }),
    ];
    expect(game.ball.holder).not.toBe('ann');
    expect(types([...events, ...game.all(0.5)])).not.toContain('throw');
  });

  it('is not thrown by a Shoot that was held since before she caught it', () => {
    const game = practice();
    withBall(game, 0, 0, 'right');
    Object.assign(game.ball, { holder: null, held: 'free', position: { x: 0, y: 5, z: 0 }, velocity: { x: 0, y: 0, z: 0 } });
    game.ann.ball = null;
    const events = game.play(1.5, { shoot: true });
    expect(types(events)).toContain('catch');
    expect(types([...events, ...game.play(0.5)])).not.toContain('throw');
  });
});
