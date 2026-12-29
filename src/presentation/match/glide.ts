import { MathUtils, Vector3 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Vec3 } from '../../simulation/types.ts';

/** Further than anybody or any ball moves in one step, in metres. It was put somewhere else, for a kick-off. */
const PUT = 1;

export const wasPut = (before: Vec3, now: Vec3): boolean => Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z) > PUT;

/**
 * Where to draw a player between two steps. The simulation puts everybody back in place in a single step, but
 * nothing should teleport, so in the picture they run there.
 */
export function createGlide() {
  const at = new Vector3();
  const now = new Vector3();
  /** From where they are to where they were. */
  const behind = new Vector3();
  let left = 0;
  let speed = 0;

  return {
    at,
    /** How fast they are running back, in metres a second. 0 when they are not. */
    get speed() { return speed; },
    /** Which way they are running back, as for rotation.y. */
    get heading() { return Math.atan2(-behind.x, -behind.z); },
    move(before: Vec3, next: Vec3, share: number, seconds: number): void {
      now.set(next.x, next.y, next.z);
      const length = cfg('game.cues.runBackSeconds');
      if (!wasPut(before, next)) now.lerp(at.set(before.x, before.y, before.z), 1 - share);
      else if (left <= 0) {
        behind.set(before.x, before.y, before.z).sub(now);
        left = length;
      }
      const from = MathUtils.smoothstep(left, 0, length);
      left = Math.max(0, left - seconds);
      const to = MathUtils.smoothstep(left, 0, length);
      at.copy(now).addScaledVector(behind, to);
      if (seconds > 0) speed = (behind.length() * (from - to)) / seconds;
    },
  };
}
