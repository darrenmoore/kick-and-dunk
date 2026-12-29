import { MathUtils } from 'three';
import type { Vec3 } from '../../../../simulation/types.ts';
import type { Look, Moving } from '../../view.ts';

const middle = (people: readonly Moving[]) => ({
  x: people.reduce((sum, { at }) => sum + at.x, 0) / people.length,
  z: people.reduce((sum, { at }) => sum + at.z, 0) / people.length,
});

/**
 * A spot between the people and where the ball will be in a moment: `onBall` 0 is the people and 1 is the ball. It goes along with
 * them less from front to back than from side to side, and looks a bit behind them, or the sky would be out of the picture.
 */
export function between({ people, balls, pitch, lean, numbers: { onBall, ahead, deep, behind, goalward } }: Look): { x: number; z: number } {
  const toAnybody = ({ x, z }: Vec3) => Math.min(...people.map(({ at }) => Math.hypot(at.x - x, at.z - z)));
  const ball = balls.reduce<Moving | undefined>(
    (best, each) => (best && toAnybody(best.at) <= toAnybody(each.at) ? best : each), undefined);
  const on = people.length ? middle(people) : undefined;
  const [endX, endZ] = [pitch.length / 2, pitch.width / 2];
  const over = ({ x, z }: { x: number; z: number }) => ({
    // Towards the goal, or she would shoot before she sees where the keeper is.
    x: MathUtils.clamp(x + lean * goalward, Math.min(x, -endX), Math.max(x, endX)), z: z * deep - behind,
  });
  if (!ball) return over(on ?? { x: 0, z: 0 });
  // It bounces off the walls, so looking past them would only have to be taken back.
  const next = {
    x: MathUtils.clamp(ball.at.x + ball.velocity.x * ahead, -endX, endX),
    z: MathUtils.clamp(ball.at.z + ball.velocity.z * ahead, -endZ, endZ),
  };
  return over(on ? { x: MathUtils.lerp(on.x, next.x, onBall), z: MathUtils.lerp(on.z, next.z, onBall) } : next);
}
