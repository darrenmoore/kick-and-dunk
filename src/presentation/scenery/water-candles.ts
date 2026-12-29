import {
  type BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, type Material, SphereGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, sides } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { atPlaces, glow, joined, moving, ORDER, plane, repeatable, toon } from './shared/build.ts';

/** Between the market boats by the fence and the boats that sail by, so that none drifts through another. */
const LANE = { near: 1.85, far: 2.45, sway: 0.08 };

/** Leaf boats with a flower and a candle, drifting down the river. */
export default definePiece({
  label: 'Candles on the water',
  settings: {
    count: { kind: 'number', label: 'How many', default: 28, min: 1, max: 100, step: 1 },
    petals: { kind: 'color', label: 'Flower', default: '#ff7ab4' },
    leaves: { kind: 'color', label: 'Leaves', default: '#4fa84a' },
    flame: { kind: 'color', label: 'Candle light', default: '#ffb848' },
    speed: { kind: 'number', label: 'Speed', default: 0.09, min: 0, max: 1, step: 0.01 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(13);
    const fence = farSide(arena);
    // An island may stand past the corner, so they go no further.
    const reach = Math.max(...sides(arena).map(({ x }) => x)) + 1.2;
    const places = Array.from({ length: settings.count }, () => ({
      x: 0, y: 0.035, z: fence - random(LANE.near, LANE.far), turn: 0, size: random(0.75, 1.15),
    }));
    const starts = new Float32Array(places.map((_, i) => ((i + random(0, 1)) / places.length) * reach * 2));
    const parts: BufferGeometry[] = [wood(new CylinderGeometry(0.13, 0.11, 0.05, 10).translate(0, 0.025, 0), '#3f7a34')];
    for (const [count, out, lean, tall, ink] of [[9, 0.12, 0.95, 0.15, settings.leaves], [7, 0.075, 0.6, 0.13, settings.petals]] as const) {
      for (let i = 0; i < count; i++) {
        parts.push(wood(
          new ConeGeometry(0.042, tall, 4, 1, true).scale(1, 1, 0.45).translate(0, tall / 2, 0).rotateX(lean).translate(0, 0.045, out)
            .rotateY((i / count) * Math.PI * 2), ink));
      }
    }
    parts.push(
      wood(new CylinderGeometry(0.017, 0.017, 0.16, 5).translate(0, 0.13, 0), '#fff0c8'),
      wood(new SphereGeometry(0.03, 6, 5).scale(0.8, 1.6, 0.8).translate(0, 0.25, 0), '#ffe890'),
    );
    const drift = `
      float along = mod(start + time * speed, ${(reach * 2).toFixed(2)}) - ${reach.toFixed(2)};
      transformed *= smoothstep(0.0, 0.9, ${reach.toFixed(2)} - abs(along));
      transformed.x += along / instanceMatrix[0].x;
      transformed.z += ${LANE.sway} * sin(time * 0.3 + start * 3.0);
      transformed.y += 0.01 * sin(time * 1.7 + start * 5.0);`;
    const times: { value: number }[] = [];
    const float = (geometry: BufferGeometry, material: Material) => {
      times.push(moving(material, drift, { uniforms: { speed: { value: settings.speed } }, attributes: ['start'] }));
      const mesh = atPlaces(geometry.setAttribute('start', new InstancedBufferAttribute(starts, 1)), material, places);
      mesh.frustumCulled = false;
      return mesh;
    };
    const paint = toon();
    paint.side = DoubleSide;
    const object = new Group().add(float(joined(parts), paint));
    if (quality === 'high') {
      const halo = float(joined([
        plane(0.6, 0.6, settings.flame).translate(0, 0.24, 0.05),
        plane(0.62, 0.95, settings.flame).rotateX(-Math.PI / 2).translate(0, 0.012, 0.32),
      ]), glow('#ffffff', 0.7));
      halo.renderOrder = ORDER.behindFence;
      object.add(halo);
    }
    return { object, update: (seconds) => times.forEach((time) => (time.value += seconds)) };
  },
});
