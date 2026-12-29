import { Color, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { cfg } from '../../content/config.ts';
import type { Effect } from '../library/effect.ts';
import { drawn, repeatable } from '../scenery/shared/build.ts';
import { once } from './shared/once.ts';

const PICTURE = 512;

/** Cracks from the middle outwards, each a line of zigzags that gets thinner, some with a branch. */
const cracks = once(() => drawn(PICTURE, PICTURE, (pen) => {
  const between = repeatable(7);
  const middle = PICTURE / 2;
  pen.translate(middle, middle);
  pen.strokeStyle = pen.fillStyle = '#fff';
  pen.lineCap = 'round';
  const crack = (x: number, y: number, angle: number, long: number, thick: number, branches: boolean) => {
    const parts = 5;
    for (let i = 0; i < parts; i++) {
      const way = angle + (i % 2 ? 1 : -1) * between(0.25, 0.6);
      const [toX, toY] = [x + (Math.cos(way) * long) / parts, y + (Math.sin(way) * long) / parts];
      pen.lineWidth = Math.max(2, thick * (1 - i / parts));
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(toX, toY);
      pen.stroke();
      [x, y] = [toX, toY];
      if (branches && i === 1) crack(x, y, angle + between(0.5, 0.9), long * 0.45, thick * 0.5, false);
    }
  };
  const count = 8;
  for (let i = 0; i < count; i++) crack(0, 0, ((i + between(-0.25, 0.25)) / count) * Math.PI * 2, middle * between(0.7, 0.98), 15, i % 2 === 0);
  pen.beginPath();
  pen.arc(0, 0, 26, 0, Math.PI * 2);
  pen.fill();
}));

/** Somebody has landed so hard that the ground cracks. It glows, goes dark and is whole again. */
const groundCrack: Effect = {
  label: 'Cracks in the ground',
  seconds: () => cfg('effects.groundCrack.seconds'),
  shownAt: 'ball',
  closeUp: 1.8,
  build({ random }) {
    const flat = (order: number) => {
      const mesh = new Mesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new MeshBasicMaterial({
        map: cracks(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -5,
      }));
      mesh.position.y = 0.02;
      mesh.renderOrder = order;
      return mesh;
    };
    const [dark, light] = [flat(-6), flat(-5)];
    dark.material.color.set('#140f22');
    light.material.color.copy(new Color('#ffc531'));
    const object = new Group().add(dark, light);
    let power = 1;
    return {
      object,
      start({ strength }) {
        power = MathUtils.lerp(0.6, 1, strength);
        object.rotation.y = random() * Math.PI * 2;
      },
      draw(age) {
        const { seconds, size } = cfg('effects.groundCrack');
        const open = 1 - (1 - Math.min(1, age / 0.14)) ** 3;
        dark.scale.setScalar(size * power * open);
        light.scale.setScalar(size * power * open);
        dark.material.opacity = 0.75 * Math.min(1, (seconds - age) / (seconds * 0.5));
        light.material.opacity = Math.max(0, 1 - age / (seconds * 0.4)) ** 1.5;
      },
    };
  },
};
export default groundCrack;
