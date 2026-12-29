import { type BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, MathUtils, Shape, TorusGeometry, Vector2 } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { joined, painted } from '../scenery/shared/build.ts';
import { outlined } from './shared/outlined.ts';
import { createSparks } from './shared/sparks.ts';

const GOLD = '#ffc21f', DEEP = '#e8860c', PALE = '#fff2a0';

/** Paler towards the top and with a bright stripe down one side, so that it looks polished. */
function polished(geometry: BufferGeometry): BufferGeometry {
  const whole = painted(geometry, GOLD);
  const at = whole.getAttribute('position');
  const ink = whole.getAttribute('color');
  const color = new Color();
  for (let i = 0; i < at.count; i++) {
    const around = Math.atan2(at.getX(i), at.getZ(i));
    const stripe = Math.max(0, 1 - Math.abs(around + 0.55) / 0.22);
    color.set(DEEP).lerp(new Color(GOLD), MathUtils.smoothstep(at.getY(i), 0.1, 0.7)).lerp(new Color(PALE), stripe * 0.95);
    ink.setXYZ(i, color.r, color.g, color.b);
  }
  return whole;
}

function star(size: number, deep: number): BufferGeometry {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? size * 0.45 : size;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false });
}

/** 1 high, with its foot at 0,0,0. The handles stick out at both sides. */
function cup(): BufferGeometry {
  const side = [[0.0, 0.13], [0.21, 0.13], [0.21, 0.17], [0.1, 0.2], [0.065, 0.27], [0.085, 0.33], [0.2, 0.4], [0.31, 0.53], [0.36, 0.72], [0.375, 0.93], [0.41, 0.97], [0.41, 1.0], [0.355, 1.0], [0.33, 0.9], [0, 0.78]];
  const handles = [-1, 1].map((way) => polished(new TorusGeometry(0.19, 0.04, 7, 18, Math.PI * 1.25).rotateZ(-Math.PI * 0.62).scale(way, 1, 1).translate(way * 0.38, 0.72, 0)));
  // Turned inside out by the mirror, so put the right way round again.
  const [left] = handles;
  if (left) {
    for (const name of ['position', 'normal', 'color'] as const) {
      const values = left.getAttribute(name);
      for (let i = 0; i < values.count; i += 3) {
        const [x, y, z] = [values.getX(i), values.getY(i), values.getZ(i)];
        values.setXYZ(i, values.getX(i + 1), values.getY(i + 1), values.getZ(i + 1));
        values.setXYZ(i + 1, x, y, z);
      }
    }
  }
  return joined([
    polished(new LatheGeometry(side.map(([x = 0, y = 0]) => new Vector2(x, y)), 26)),
    ...handles,
    painted(new CylinderGeometry(0.25, 0.28, 0.13, 26).translate(0, 0.065, 0), '#3a2350'),
    painted(new CylinderGeometry(0.262, 0.264, 0.035, 26).translate(0, 0.07, 0), '#ffe27a'),
    painted(star(0.15, 0.05).translate(0, 0.72, 0.335), '#fffbe0'),
  ].map((part) => {
    part.deleteAttribute('uv');
    return part;
  }));
}

/** The big golden cup, standing on 0,0,0. It twinkles. `strength` is how big it is, up to the size in the settings. */
const giantCup: Effect = {
  label: 'Giant cup',
  seconds: () => cfg('ending.effects.giantCup.seconds'),
  shownAt: 'ball',
  closeUp: 1.4,
  build({ random }) {
    const gold = outlined(cup(), 0.014);
    const glints = createSparks(cfg('ending.effects.giantCup.sparks'), { drag: 2.2, fall: 0.5 });
    let power = 1;
    return {
      object: new Group().add(gold, glints.object),
      start({ strength }) {
        power = strength;
        glints.start((i, speed, ink) => {
          const around = random() * Math.PI * 2;
          speed.set(Math.cos(around), 0.2 + random(), Math.sin(around)).multiplyScalar(1.6 + random() * 1.8);
          ink.set(i % 3 ? '#ffe27a' : '#ffffff');
        });
      },
      draw(age) {
        const { size, landSeconds, sparkleEvery, dropFrom } = cfg('ending.effects.giantCup');
        const big = size * power;
        // It falls into place, and is squashed for a moment when it lands.
        const since = age - landSeconds;
        const squash = isCalm() || since < 0 ? 1 : 1 - Math.sin(Math.min(1, since / 0.35) * Math.PI) * 0.22;
        gold.position.y = since < 0 && !isCalm() ? dropFrom * (1 - (age / landSeconds) ** 2) : 0;
        gold.scale.set(big / Math.sqrt(squash), big * squash, big / Math.sqrt(squash));
        gold.rotation.y = isCalm() ? 0 : Math.sin(age * 1.4) * 0.22;
        const burst = Math.max(0, since) % sparkleEvery;
        glints.object.position.y = big * 0.95;
        glints.draw({ age: burst, size: 0.13, brightness: since < 0 ? 0 : Math.max(0, 1 - burst / 1.3), sparkle: 1 });
      },
    };
  },
};
export default giantCup;
