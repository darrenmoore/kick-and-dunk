import { AdditiveBlending, Color, InstancedMesh, MathUtils, MeshBasicMaterial, Object3D, Shape, ShapeGeometry } from 'three';
import type { Arena } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { steeredBy } from '../../simulation/steering.ts';
import type { MatchState, Side } from '../../simulation/types.ts';
import { disposeAll } from '../arena/dispose.ts';

/** Enough for the longest pitch. */
const MOST = 40;
/** Above the pitch lines and the marks under players. */
const LIFT = 0.03;
/** Metres in which they appear in front of her, and go in at the goal. */
const COMES = 1.4, GOES = 0.8;
/** Slower than this is standing still. */
const STANDING = 0.5;

/** Points along +X, 1 wide. */
function arrow(): ShapeGeometry {
  const shape = new Shape();
  shape.moveTo(-0.3, -0.5);
  shape.lineTo(0.06, -0.5);
  shape.lineTo(0.42, 0);
  shape.lineTo(0.06, 0.5);
  shape.lineTo(-0.3, 0.5);
  shape.lineTo(0.06, 0);
  const geometry = new ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/**
 * Arrows on the ground that run from her into the goal she scores in. They are there before each kick-off, and when she
 * stands still with the ball, whomever she plays, because that is when she does not know where to go.
 */
export function createWay({ arena, goal, mine, settings, color: bright = cfg('game.cues.way.color') }: {
  arena: Arena; goal: Side; mine: string; settings(): { calm: boolean }; color?: string;
}) {
  const object = new InstancedMesh(arrow(), new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false }), MOST);
  object.frustumCulled = false;
  object.renderOrder = -1;
  const end = { x: ((goal === 'right' ? 1 : -1) * arena.pitch.length) / 2, z: 0 };
  const place = new Object3D();
  const color = new Color();
  const black = new Color(0);
  let along = 0;
  let still = 0;
  let solid = 0;

  return {
    object,
    draw(state: MatchState, seconds: number) {
      const { players, clock } = state;
      const me = players.find(({ id }) => id === steeredBy(state, mine));
      if (!me) return;
      const { spacing, size, speed, afterSeconds, fadeSeconds } = cfg('game.cues.way');
      const { position, velocity, ball } = me;
      still = ball !== null && Math.hypot(velocity.x, velocity.z) < STANDING ? still + seconds : 0;
      const isWanted = clock?.phase === 'kick-off' || (clock?.phase === 'play' && still > afterSeconds);
      solid = MathUtils.clamp(solid + (isWanted ? seconds : -seconds) / fadeSeconds, 0, 1);
      object.visible = solid > 0;
      if (!object.visible) return;

      if (!settings().calm) along = (along + seconds * speed) % spacing;
      const [x, z] = [end.x - position.x, end.z - position.z];
      const far = Math.hypot(x, z);
      place.rotation.y = Math.atan2(-z, x);
      object.count = Math.min(MOST, Math.max(0, Math.ceil((far - along) / spacing)));
      for (let i = 0; i < object.count; i++) {
        const at = along + i * spacing;
        place.position.set(position.x + (x / far) * at, LIFT, position.z + (z / far) * at);
        place.scale.setScalar(size);
        place.updateMatrix();
        object.setMatrixAt(i, place.matrix);
        // Added to the ground, so darker is fainter.
        const light = solid * MathUtils.clamp((at - COMES / 2) / COMES, 0, 1) * MathUtils.clamp((far - at) / GOES, 0, 1);
        object.setColorAt(i, color.set(bright).lerp(black, 1 - light));
      }
      object.instanceMatrix.needsUpdate = true;
      if (object.instanceColor) object.instanceColor.needsUpdate = true;
    },
    dispose: () => disposeAll(object),
  };
}
