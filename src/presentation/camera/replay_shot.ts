import { type PerspectiveCamera, Vector3 } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { arenaShape } from '../../simulation/arena_shape.ts';
import type { Side, Vec3 } from '../../simulation/types.ts';

/** The camera stays this far inside the near line, in metres, on whatever size of pitch. */
const NEAR_LINE = 0.7;

/** A camera beside the goal or the hoop, for seeing a great one again. It stands still and only looks after the ball. */
export function createReplayShot(arena: Arena, { type, side }: { type: 'goal' | 'hoop'; side: Side }) {
  const { ends } = arenaShape(arena);
  const end = side === 'left' ? ends[0] : ends[1];
  const { goal, hoop, direction } = end;
  const target = type === 'goal' ? new Vector3(goal.x, goal.height / 2, 0) : new Vector3(hoop.x, hoop.y, hoop.z);
  const looks = new Vector3();
  const middle = new Vector3();

  return {
    /** `ball` is where it is in this picture. */
    place(camera: PerspectiveCamera, ball: Vec3): void {
      const { beyond, beside, height, fieldOfView, follow, inside } = cfg(`camera.replay.${type}`);
      camera.position.set(goal.x + direction * beyond, height, Math.min(beside, arena.pitch.width / 2 - NEAR_LINE));
      // A bit into the pitch, because outside there is nothing to see.
      middle.copy(target).setX(target.x - direction * inside);
      looks.set(ball.x, ball.y, ball.z).sub(middle).multiplyScalar(follow).add(middle);
      camera.fov = fieldOfView;
      camera.near = 0.1;
      camera.far = 1000;
      camera.lookAt(looks);
      camera.updateProjectionMatrix();
    },
  };
}
