import { Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { ringPicture } from './shared/rings.ts';
import { createSparks } from './shared/sparks.ts';

/** Both feet into a puddle: drops flying up all round, and a ring running out over the water. 0,0,0 is the ground. */
const splash: Effect = {
  label: 'Splash',
  seconds: () => cfg('ending.effects.splash.seconds'),
  shownAt: 'ball',
  closeUp: 1.4,
  build({ random }) {
    const drops = createSparks(cfg('ending.effects.splash.drops'), { drag: 0.6, fall: 9 });
    const ring = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: ringPicture(), color: '#a8e4ff', transparent: true, depthWrite: false }));
    ring.position.y = 0.03;
    let power = 1;
    return {
      object: new Group().add(drops.object, ring),
      start({ strength }) {
        power = MathUtils.lerp(0.6, 1, strength);
        const { up, out } = cfg('ending.effects.splash');
        drops.start((i, speed, ink) => {
          const around = random() * Math.PI * 2;
          speed.set(Math.cos(around) * out * (0.5 + random()), up * (0.55 + random() * 0.6), Math.sin(around) * out * (0.5 + random())).multiplyScalar(power);
          ink.set(i % 3 ? '#7fd4ff' : '#ffffff');
        });
      },
      draw(age) {
        const { seconds, size, ringSize } = cfg('ending.effects.splash');
        const share = Math.min(1, age / seconds);
        drops.draw({ age, size, brightness: 0.95 * (1 - share ** 3) });
        ring.scale.setScalar(Math.max(0.01, ringSize * power * (1 - (1 - share) ** 2)));
        ring.material.opacity = 0.7 * (1 - share);
      },
    };
  },
};
export default splash;
