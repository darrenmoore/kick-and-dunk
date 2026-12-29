import {
  BoxGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, MathUtils, Matrix4, MeshBasicMaterial, Quaternion,
  Sprite, SpriteMaterial, type Texture, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { drawn } from '../scenery/shared/build.ts';
import { once } from './shared/once.ts';

const PICTURE = 256;
const POINTS = 11;
const FORWARD = new Vector3(0, 0, 1);

/** A comic-book star with uneven points. White, so that it takes any colour. */
function star(wide: number): Texture {
  return drawn(PICTURE, PICTURE, (pen) => {
    pen.translate(PICTURE / 2, PICTURE / 2);
    pen.beginPath();
    for (let i = 0; i < POINTS * 2; i++) {
      const long = [1, 0.72, 0.88][(i / 2) % 3] ?? 0.8;
      const reach = (i % 2 ? 0.4 : long) * wide * (PICTURE / 2 - 2);
      const angle = (i / (POINTS * 2)) * Math.PI * 2;
      pen.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    }
    pen.closePath();
    pen.fillStyle = '#fff';
    pen.fill();
  });
}

const wideStar = once(() => star(1));
const slimStar = once(() => star(0.62));

/** The flash where a foot meets the ball. The ball stays in front of it. */
const kickBurst: Effect = {
  label: 'Kick burst',
  seconds: () => cfg('effects.kickBurst.seconds'),
  shownAt: 'ball',
  closeUp: 1,
  build({ random }) {
    const layer = (color: string, map: Texture, order: number) => {
      const sprite = new Sprite(new SpriteMaterial({ map, color, transparent: true, depthWrite: false }));
      sprite.renderOrder = order;
      return sprite;
    };
    const outer = layer('#ffffff', wideStar(), 1);
    const inner = layer('#fff7c9', slimStar(), 2);

    const count = cfg('effects.kickBurst.sparks');
    const sparks = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#ffd23f' }), count);
    sparks.instanceMatrix.setUsage(DynamicDrawUsage);
    sparks.frustumCulled = false;
    const ways = Array.from({ length: count }, () => new Vector3());

    let power = 1;
    const white = new Color('#ffffff');
    const matrix = new Matrix4();
    const at = new Vector3();
    const turn = new Quaternion();
    const scale = new Vector3();

    return {
      object: new Group().add(outer, inner, sparks),
      start({ color, strength }) {
        power = MathUtils.lerp(0.55, 1, strength);
        // A little lighter than the shirt, or a blue one disappears against a dark pitch.
        outer.material.color.set(color).lerp(white, 0.06);
        outer.material.rotation = inner.material.rotation = random() * Math.PI * 2;
        ways.forEach((way, i) => {
          const angle = ((i + random() * 0.7) / count) * Math.PI * 2;
          way.set(Math.cos(angle), 0.15 + random() * 0.9, Math.sin(angle)).normalize().multiplyScalar(0.7 + random() * 0.6);
        });
      },
      draw(age) {
        const { seconds, size, sparkSpeed } = cfg('effects.kickBurst');
        const share = MathUtils.clamp(age / seconds, 0, 1);
        // Nearly full size at once, so that it answers the press on the very next picture.
        const grown = 1 - (1 - share) ** 3;
        outer.scale.setScalar(size * power * MathUtils.lerp(0.55, 1, grown));
        inner.scale.copy(outer.scale);
        outer.material.opacity = 1 - share ** 2;
        inner.material.opacity = 1 - share ** 1.5;
        const thin = 0.045 * (1 - share);
        ways.forEach((way, i) => {
          at.copy(way).multiplyScalar(0.2 + (sparkSpeed * power * seconds * grown) / 2);
          turn.setFromUnitVectors(FORWARD, scale.copy(way).normalize());
          sparks.setMatrixAt(i, matrix.compose(at, turn, scale.set(thin, thin, 0.26 * (1 - share))));
        });
        sparks.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
export default kickBurst;
