import { Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, type Texture } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { drawn } from '../scenery/shared/build.ts';
import { behindBall } from './shared/behind_ball.ts';
import { once } from './shared/once.ts';
import { ringPicture } from './shared/rings.ts';
import { createSparks, vivid } from './shared/sparks.ts';

const PICTURE = 512;
const BOLTS = 9;

/** Comic-book lightning in every direction, with nothing in the middle, where the hoop and the ball are. */
function lightning(edge: number): Texture {
  return drawn(PICTURE, PICTURE, (pen) => {
    const middle = PICTURE / 2;
    pen.translate(middle, middle);
    pen.fillStyle = pen.strokeStyle = '#fff';
    pen.lineJoin = 'miter';
    pen.lineWidth = edge * 2;
    for (let i = 0; i < BOLTS; i++) {
      const long = [1, 0.72, 0.86][i % 3] ?? 1;
      const at = (share: number) => middle * (0.36 + 0.58 * share * long);
      const wide = 17;
      pen.beginPath();
      // Down one side of a zigzag and back up the other.
      const zig: [number, number][] = [[-wide, 0], [wide * 0.3, 0.42], [-wide * 0.55, 0.38], [wide * 0.6, 1], [wide * 0.35, 0.55], [wide * 1.1, 0.6], [wide * 0.7, 0]];
      zig.forEach(([x, share], j) => (j ? pen.lineTo(x, -at(share)) : pen.moveTo(x, -at(share))));
      pen.closePath();
      pen.fill();
      if (edge) pen.stroke();
      pen.rotate((Math.PI * 2) / BOLTS);
    }
  });
}
const bolts = once(() => lightning(0));
const edges = once(() => lightning(7));

/** The ball has just been smashed through the hoop: lightning all round it, a ring that bursts outwards, and sparks raining down. */
const hoopSlam: Effect = {
  label: 'Slam at the hoop',
  seconds: () => cfg('effects.hoopSlam.seconds'),
  shownAt: 'goal',
  closeUp: 2.6,
  build({ random, quality }) {
    const facing = (map: Texture) => {
      const flat = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map, depthTest: false }));
      flat.frustumCulled = false;
      flat.onBeforeRender = (_renderer, _scene, camera) => {
        // Towards the camera, turned by its own angle, wherever that is.
        // The whole effect may have been turned the way the ball went, so that is taken off first.
        flat.parent?.getWorldQuaternion(flat.quaternion).invert().multiply(camera.quaternion).multiply(spin.quaternion);
        flat.updateMatrixWorld();
      };
      return behindBall(flat);
    };
    const spin = new Group();
    const dark = facing(edges());
    const bright = facing(bolts());
    bright.renderOrder = 2;
    const ring = behindBall(new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: ringPicture() })));
    const sparks = createSparks(Math.round(cfg('effects.hoopSlam.sparks') * (quality === 'low' ? 0.4 : 1)), { drag: 2.2, fall: 14 });
    behindBall(sparks.object);
    const gold = new Color('#ffd23f');
    dark.material.color.set('#ff6a13');
    bright.material.color.set('#fff0a0');
    let power = 1;
    let strong = 1;
    return {
      object: new Group().add(dark, bright, ring, sparks.object),
      start({ color, strength }) {
        strong = strength;
        power = MathUtils.lerp(0.5, 1, strength);
        spin.rotation.z = random() * Math.PI * 2;
        ring.material.color.copy(vivid(color));
        const fastest = cfg('effects.hoopSlam.sparkSpeed') * power;
        sparks.start((i, speed, ink) => {
          const angle = random() * Math.PI * 2;
          speed.set(Math.cos(angle) * (0.4 + random() * 0.6), random() * 0.5 - 0.1, Math.sin(angle) * (0.4 + random() * 0.6)).multiplyScalar(fastest);
          ink.copy(i % 3 ? gold : vivid(color));
        });
      },
      draw(age) {
        const { seconds, size, sparkSize } = cfg('effects.hoopSlam');
        const share = MathUtils.clamp(age / seconds, 0, 1);
        const open = 1 - (1 - Math.min(1, share * 2.2)) ** 3;
        const wide = size * power * MathUtils.lerp(0.55, 1, open);
        for (const flat of [dark, bright]) {
          flat.scale.setScalar(wide);
          flat.material.opacity = Math.min(1, (1 - share) * 1.6) * MathUtils.lerp(0.75, 1, strong);
        }
        ring.scale.setScalar(size * power * MathUtils.lerp(0.2, 0.95, 1 - (1 - share) ** 2.5));
        ring.material.opacity = (1 - share) ** 1.2;
        sparks.draw({ age, size: sparkSize, brightness: Math.max(0, 1 - share) ** 0.7 });
      },
    };
  },
};
export default hoopSlam;
