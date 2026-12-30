import { type BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { isCalm } from '../library/lettering.ts';
import { glow, joined, painted } from '../scenery/shared/build.ts';
import { createMany } from './shared/many.ts';

/** Metres under the ground where they wait and turn round. */
const BELOW = 1;
/** The paper of some is a little redder or yellower than that of others. */
const PAPERS = ['#ffffff', '#ffe2c0', '#fff3c8', '#ffcfb0'];

/** Brightest at the bottom, where the flame is. */
function lit(geometry: BufferGeometry, low: string, high: string): BufferGeometry {
  const plain = geometry.toNonIndexed();
  geometry.dispose();
  plain.computeBoundingBox();
  const { min, max } = plain.boundingBox!;
  const at = plain.getAttribute('position');
  const [from, to, now] = [new Color(low), new Color(high), new Color()];
  plain.setAttribute('color', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => now.lerpColors(from, to, (at.getY(i) - min.y) / (max.y - min.y || 1)).toArray()).flat(), 3));
  return plain;
}

/** A paper bag that is open below, wide at the shoulders, with a ring to hold it by. A metre high, and 0 is its middle. */
function lantern(): BufferGeometry {
  return joined([
    lit(new CylinderGeometry(0.4, 0.29, 0.74, 10, 3, true), '#fff0a0', '#ff8a2a'),
    lit(new CylinderGeometry(0.2, 0.4, 0.2, 10, 1).translate(0, 0.47, 0), '#ff8a2a', '#e8601c'),
    painted(new CylinderGeometry(0.3, 0.3, 0.05, 10, 1, true).translate(0, -0.38, 0), '#8a3a12'),
    painted(new CylinderGeometry(0.13, 0.13, 0.05, 8).translate(0, -0.34, 0), '#fffbe0'),
  ]);
}

/** Paper lanterns with a flame in them, which float up into the evening on all sides. 0,0,0 is the ground in the middle. */
const paperLanterns: Effect = {
  label: 'Paper lanterns',
  seconds: () => cfg('ending.effects.paperLanterns.seconds'),
  shownAt: 'goal',
  closeUp: 4,
  build({ random, quality }) {
    const count = cfg(quality === 'low' ? 'ending.effects.paperLanterns.manyOnLow' : 'ending.effects.paperLanterns.many');
    const paper = createMany(lantern(), new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), count, { line: 0 });
    const light = quality === 'low' ? undefined : createMany(painted(new PlaneGeometry(1, 1), '#ffffff'), glow('#ffa040', cfg('ending.effects.paperLanterns.glow')), count, { line: 0 });
    const own = Array.from({ length: count }, (_, i) => {
      const { near, far, size } = cfg('ending.effects.paperLanterns');
      // Shared out over the width and the depth, so that there is never a hole.
      const share = (i + random()) / count;
      return { across: ((share * 7) % 1) - 0.5, z: near + (far - near) * ((i * 0.618) % 1), from: random(), size: size * (0.8 + random() * 0.4), fast: 0.8 + random() * 0.4, sway: random() * 6.3 };
    });
    own.forEach((_, i) => paper.tint(i, PAPERS[i % PAPERS.length] ?? '#ffffff'));
    return {
      object: new Group().add(paper.object, ...(light ? [light.object] : [])),
      start() {},
      draw(age) {
        const { speed, high, keepClear, across: wide, widerPerMetre, glowSize } = cfg('ending.effects.paperLanterns');
        const pace = isCalm() ? 0.5 : 1;
        own.forEach(({ across, z, from, size, fast, sway }, i) => {
          // The first are let go at the start and the others after them, so that they come up from the ground and are not simply there.
          const risen = age * speed * fast * pace - from * high;
          const y = risen < 0 ? -BELOW : (risen % (high + BELOW)) - BELOW;
          // The further off, the more of the picture there is to fill.
          const x = across * (wide - z * widerPerMetre);
          const clear = z > keepClear.z && Math.abs(x) < keepClear.x ? Math.sign(x || 1) * (keepClear.x + Math.abs(x)) : x;
          const swing = Math.sin(age * 0.5 * pace + sway);
          const now = risen < 0 ? 0 : size;
          paper.put(i, clear + swing * 0.25, y, z, now, { y: sway, z: swing * 0.07 });
          light?.put(i, clear + swing * 0.25, y, z + size * 0.5, now * glowSize);
        });
        paper.placed();
        light?.placed();
      },
    };
  },
};
export default paperLanterns;
