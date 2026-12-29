import { InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { drawn, moving, ORDER, repeatable } from './shared/build.ts';
import { diorama, EYE, lensOf } from './shared/diorama.ts';
import { AVENUE } from './shared/metropolis.ts';

const PUFFS = 9;

const puffPicture = () => drawn(128, 128, (pen) => {
  const random = repeatable(3);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [64 + random(-26, 26), 64 + random(-24, 24), random(16, 34)];
    const soft = pen.createRadialGradient(x, y, 0, x, y, r);
    soft.addColorStop(0, 'rgb(255 255 255 / 0.17)');
    soft.addColorStop(1, 'rgb(255 255 255 / 0)');
    pen.fillStyle = soft;
    pen.fillRect(0, 0, 128, 128);
  }
});

/** Steam that rises from the roofs and streets of the city and drifts away. */
export default definePiece({
  label: 'Steam',
  settings: {
    color: { kind: 'color', label: 'Steam', default: '#ffe6d2' },
    columns: { kind: 'number', label: 'How many', default: 8, min: 1, max: 30, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.3, max: 3, step: 0.1 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(61);
    const { zoom, horizon } = lensOf(arena);
    const columns = quality === 'low' ? Math.ceil(settings.columns / 2) : settings.columns;
    const count = columns * PUFFS;
    const material = new MeshBasicMaterial({ map: puffPicture(), color: settings.color, transparent: true, depthWrite: false, vertexColors: false });
    const starts = new Float32Array(count);
    const mesh = new InstancedMesh(
      new PlaneGeometry(1, 1).setAttribute('start', new InstancedBufferAttribute(starts, 1)), material, count);
    for (let column = 0; column < columns; column++) {
      // Spread over the width of the picture. The one in the middle comes out of the street.
      const free = ((column + 0.5) / columns - 0.5) * 25 + random(-0.7, 0.7);
      // None in front of the big screen.
      const across = free > 5.3 && free < 9.2 ? 9.6 : free;
      const away = random(150, 330);
      const street = column === Math.floor(columns / 2);
      const x = street ? AVENUE.wide * 0.3 : (across * away) / zoom;
      const y = street ? 6 : EYE + ((random(0.75, 1.25) - horizon) * away) / zoom;
      const big = settings.size * (away / 250) * random(9, 15);
      for (let i = 0; i < PUFFS; i++) {
        const n = column * PUFFS + i;
        starts[n] = i / PUFFS + column * 0.37;
        mesh.setMatrixAt(n, new Matrix4().makeScale(big, big, big).setPosition(x, y, -away));
      }
    }
    const time = moving(material, `
      float life = fract(start + time * 0.085);
      float grown = 0.35 + 1.5 * life;
      transformed.xy *= grown * smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.72, life);
      transformed.x += 1.5 * life * life + 0.16 * sin(time * 0.7 + start * 9.0);
      transformed.y += 3.1 * life;`, { attributes: ['start'] });
    mesh.frustumCulled = false;
    mesh.renderOrder = ORDER.behindFence - 1;
    return { object: diorama(arena).add(mesh), update: (seconds) => void (time.value += seconds) };
  },
});
