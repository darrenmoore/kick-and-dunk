import { cfg } from '../content/config.ts';
import type { Ball } from './ball.ts';
import type { Runner } from './player.ts';
import type { MatchEvent, Vec3 } from './types.ts';
import type { World } from './world.ts';

/** Metres above an element at which it still counts as being on it. */
const ON_IT = 0.1;

/** Gives players and balls their push from boost pads and the like, once each time they get onto one. */
export function createBoosts({ elements }: World) {
  const on = new Set<string>();

  return (runners: readonly Runner[], balls: readonly Ball[]): MatchEvent[] => {
    const events: MatchEvent[] = [];
    elements.forEach(({ rules, near, top, way, piece }, i) => {
      const speed = rules.boost?.();
      if (!speed) return;
      const justGotOn = (who: string, at: Vec3) => {
        const key = `${i} ${who}`;
        const { x, y, z } = near(at);
        if (Math.hypot(at.x - x, at.z - z) > 1e-6 || at.y > top + ON_IT || at.y < y) {
          on.delete(key);
          return false;
        }
        if (on.has(key)) return false;
        on.add(key);
        events.push({ type: 'element', piece, at: { ...at } });
        return true;
      };
      for (const { state: { id, position, velocity }, push } of runners) {
        if (!justGotOn(`player ${id}`, position)) continue;
        for (const axis of ['x', 'z'] as const) {
          push[axis] += way[axis] * speed.player;
          velocity[axis] += way[axis] * speed.player;
        }
      }
      for (const { state: { id, held, position, velocity } } of balls) {
        if (held !== 'free' || !justGotOn(`ball ${id}`, { ...position, y: position.y - cfg('game.ball.radius') })) continue;
        velocity.x += way.x * speed.ball;
        velocity.z += way.z * speed.ball;
      }
    });
    return events;
  };
}
