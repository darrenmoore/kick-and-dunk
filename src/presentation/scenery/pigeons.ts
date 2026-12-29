import { BoxGeometry, type BufferGeometry, ConeGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, sides } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { joined, moving, repeatable } from './shared/build.ts';

const FLIGHT_SECONDS = 6.5;

/** Points with a number for how far out on a wing they are, left or right, 0 on the body. `head` says how much they nod. */
function part(geometry: BufferGeometry, ink: string, wing: (x: number) => number, head = 0): BufferGeometry {
  const plain = wood(geometry, ink);
  const at = plain.getAttribute('position');
  const fill = (value: (i: number) => number) => new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => value(i)), 1);
  return plain.setAttribute('wing', fill((i) => wing(at.getZ(i)))).setAttribute('head', fill(() => head));
}

/** Broad at the body, and swept back to a point. */
function wingShape(way: number): BufferGeometry {
  const wing = new PlaneGeometry(0.17, 0.32, 1, 3).rotateX(-Math.PI / 2).translate(0, 0.14, way * 0.2);
  const at = wing.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const out = (Math.abs(at.getZ(i)) - 0.04) / 0.32;
    at.setX(i, at.getX(i) * (1 - out * 0.75) + 0.02 - out * out * 0.12);
  }
  return wing;
}

/** They sit along the edge of the roof. When somebody scores they all fly up, go round over the city, and come back. */
export default definePiece({
  label: 'Pigeons',
  settings: {
    count: { kind: 'number', label: 'How many', default: 15, min: 1, max: 60, step: 1 },
    height: { kind: 'number', label: 'How high they sit', default: 0.88, min: 0, max: 3, step: 0.01 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 3, step: 0.1 },
  },
  build({ arena, settings }) {
    const random = repeatable(97);
    const none = () => 0;
    // Looking along +X, seen from the side.
    const bird = joined([
      part(new SphereGeometry(0.1, 7, 4).scale(1.35, 0.9, 0.85).rotateZ(0.35).translate(0, 0.1, 0), '#8fa2cc', none),
      part(new SphereGeometry(0.052, 6, 3).translate(0.115, 0.215, 0), '#56709e', none, 1),
      part(new SphereGeometry(0.058, 6, 3).scale(1, 0.8, 1).translate(0.095, 0.16, 0), '#5fc0a4', none, 0.5),
      part(new ConeGeometry(0.016, 0.05, 3).rotateZ(-Math.PI / 2).translate(0.18, 0.21, 0), '#ffb04a', none, 1),
      part(new BoxGeometry(0.15, 0.018, 0.075).rotateZ(0.3).translate(-0.16, 0.05, 0), '#4c5f90', none),
      part(new PlaneGeometry(0.02, 0.06).translate(0.0, 0.0, 0.02), '#ff8a5a', none),
      ...[-1, 1].map((way) => part(
        wingShape(way), way > 0 ? '#c2d0f0' : '#7f94c4', (z) => (z * way > 0.05 ? way * (Math.abs(z) - 0.04) : 0))),
    ]);
    const far = sides(arena).find(({ name }) => name === 'far');
    const long = (far?.length ?? 20) - 2.4;
    const { count, size } = settings;
    const mesh = new InstancedMesh(bird, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), count);
    const beats = new Float32Array(count);
    let x = -long / 2;
    for (let i = 0; i < count; i++) {
      // In little groups, as they do.
      x += (long / count) * (i % 3 === 0 ? random(1.6, 2.2) : random(0.35, 0.6));
      beats[i] = random(0, 6.28);
      const turn = random(0, 1) < 0.5 ? 0 : Math.PI;
      mesh.setMatrixAt(i, new Matrix4().makeRotationY(turn + random(-0.5, 0.5)).scale({ x: size, y: size, z: size } as never)
        .setPosition(Math.min(x, long / 2), settings.height, farSide(arena)));
    }
    bird.setAttribute('beat', new InstancedBufferAttribute(beats, 1));
    const since = { value: 99 };
    const time = moving(mesh.material, `
      float trip = clamp((since - 0.12 * (1.0 + sin(beat * 5.0))) / ${FLIGHT_SECONDS.toFixed(1)}, 0.0, 1.0);
      float up = smoothstep(0.0, 0.12, trip) * (1.0 - smoothstep(0.86, 1.0, trip));
      // Wings are folded away inside the body until they are needed.
      float spread = up;
      transformed.y += abs(wing) * (sin(time * 17.0 + beat) * 0.9 * up);
      transformed.z -= wing * (1.0 - spread);
      // Heads turn this way and that, and dip.
      float nod = head * (1.0 - up);
      transformed.x += nod * 0.016 * sin(time * 2.3 + beat * 3.0) * step(0.0, sin(time * 0.6 + beat));
      transformed.y -= nod * 0.03 * smoothstep(0.75, 1.0, sin(time * 0.9 + beat * 2.0));
      float round = trip * 6.28318;
      transformed.x += up * (0.9 + 0.4 * sin(beat)) * sin(round) * 1.9;
      transformed.y += up * (1.55 + 0.75 * sin(beat * 3.0) + 0.3 * sin(round * 2.0 + beat));
      transformed.z += up * 0.35 * sin(round * 2.0 + beat);`, { uniforms: { since }, attributes: ['wing', 'head', 'beat'] });
    mesh.frustumCulled = false;
    return {
      object: mesh,
      update(seconds) {
        time.value += seconds;
        since.value += seconds;
      },
      onScore: () => void (since.value > FLIGHT_SECONDS && (since.value = 0)),
    };
  },
});
