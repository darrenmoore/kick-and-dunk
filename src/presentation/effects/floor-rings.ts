import { Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { ringPicture } from './shared/rings.ts';
import { vivid } from './shared/sparks.ts';

/** Each ring sets off this much after the one before. */
const GAP = 0.13;
const GOLD = '#ffd23f';

/** Rings of light racing out over the pitch from where somebody scored. They lie on the ground, under everybody. */
const floorRings: Effect = {
  label: 'Floor rings',
  seconds: () => cfg('effects.floorRings.seconds'),
  shownAt: 'goal',
  closeUp: 3,
  build() {
    const rings = [0, 1].map(() => {
      const ring = new Mesh(
        new PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ map: ringPicture(), transparent: true, depthWrite: false }),
      );
      ring.position.y = 0.04;
      // Before the marks under the players and the ball, or it would paint over them.
      ring.renderOrder = -3;
      return ring;
    });
    const gold = new Color(GOLD);
    let power = 1;

    return {
      object: new Group().add(...rings),
      start({ color, strength }) {
        power = MathUtils.lerp(0.55, 1, strength);
        rings.forEach(({ material }, i) => material.color.copy(i % 2 ? gold : vivid(color)));
      },
      draw(age) {
        const { seconds, size } = cfg('effects.floorRings');
        rings.forEach((ring, i) => {
          const spread = MathUtils.clamp((age - i * GAP) / (seconds - GAP), 0, 1);
          ring.visible = spread > 0;
          ring.scale.setScalar(Math.max(0.01, size * power * (1 - (1 - spread) ** 2.4)));
          ring.material.opacity = Math.min(1, (1 - spread) * 1.7);
        });
      },
    };
  },
};
export default floorRings;
