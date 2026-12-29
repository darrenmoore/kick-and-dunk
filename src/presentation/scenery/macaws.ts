import { BufferGeometry, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, SphereGeometry } from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { joined, moving, repeatable } from './shared/build.ts';

/** `wing` is how far out on a wing a point is, and which side: 0 on the body, 1 at the far tip, -1 at the near one. */
const still = (geometry: BufferGeometry) => geometry.deleteAttribute('normal')
  .setAttribute('wing', new Float32BufferAttribute(new Float32Array(geometry.getAttribute('position').count), 1));

interface Inks { body: string; first: string; second: string; ends: string }

/** One wing in three bands of colour, wide at the body and fingered at the end. */
function wing(way: 1 | -1, { first, second, ends }: Inks): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const out: number[] = [];
  const front = (t: number) => 0.13 - 0.1 * t * t;
  const back = (t: number) => -0.16 - 0.1 * Math.sin(t * 2.6) + 0.16 * t * t;
  const put = (ink: Color, ...corners: [number, number][]) => corners.forEach(([x, t]) => {
    position.push(x, 0.03, t * 0.52 * way);
    color.push(ink.r, ink.g, ink.b);
    out.push(t * way);
  });
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i / 6, (i + 1) / 6];
    const bands = [first, first, second, ends].map((ink) => new Color(ink).multiplyScalar(way > 0 ? 0.82 : 1));
    for (let n = 0; n < 3; n++) {
      const at = (t: number, share: number) => front(t) + (back(t) - front(t)) * share;
      const ink = bands[n + (i > 3 ? 1 : 0)] ?? new Color(first);
      put(ink, [at(a, n / 3), a], [at(b, n / 3), b], [at(b, (n + 1) / 3), b], [at(a, n / 3), a], [at(b, (n + 1) / 3), b], [at(a, (n + 1) / 3), a]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('wing', new Float32BufferAttribute(out, 1));
  return geometry.setIndex(Array.from({ length: position.length / 3 }, (_, i) => i));
}

function macaw(inks: Inks, x: number, y: number, z: number): BufferGeometry[] {
  return [
    still(wood(new SphereGeometry(1, 7, 5).scale(0.22, 0.085, 0.08), inks.body)),
    still(wood(new SphereGeometry(0.085, 6, 5).translate(0.23, 0.03, 0), inks.body)),
    still(wood(new SphereGeometry(0.05, 5, 4).translate(0.265, 0.022, 0.035), '#fff8ea')),
    still(wood(new ConeGeometry(0.045, 0.11, 6).rotateZ(-2.2).translate(0.33, 0.005, 0), '#2a2036')),
    still(wood(new ConeGeometry(0.055, 0.62, 5).scale(1, 1, 0.5).rotateZ(Math.PI / 2).translate(-0.46, -0.01, 0), inks.second)),
    still(wood(new ConeGeometry(0.035, 0.75, 4).scale(1, 1, 0.5).rotateZ(Math.PI / 2).translate(-0.5, 0.01, 0.01), inks.body)),
    wing(1, inks), wing(-1, inks),
  ].map((each) => each.translate(x, y, z));
}

/** Red parrots and blue ones, always two and two, flying over the beach. A whole flock comes when somebody scores. */
export default definePiece({
  label: 'Parrots in pairs',
  settings: {
    height: { kind: 'number', label: 'Height', default: 3.0, min: 1, max: 6, step: 0.1 },
    size: { kind: 'number', label: 'Size', default: 0.8, min: 0.2, max: 3, step: 0.05 },
    speed: { kind: 'number', label: 'Speed', default: 1.5, min: 0.2, max: 6, step: 0.1 },
    low: { kind: 'number', label: 'Height of the pair by the boards', default: 1.7, min: 1, max: 6, step: 0.05 },
    flock: { kind: 'number', label: 'Pairs at a goal', default: 7, min: 0, max: 20, step: 1 },
  },
  build({ arena, settings, quality }) {
    const random = repeatable(23);
    const fence = farSide(arena);
    const reach = halfWidthAt(arena, fence) * 0.72 + 1;
    const calm = quality === 'low' ? 1 : 2;
    const pairs = calm + (quality === 'low' ? Math.ceil(settings.flock / 2) : settings.flock);
    const geometry = joined([
      ...macaw({ body: '#ff3326', first: '#ff3326', second: '#ffc41e', ends: '#1f6ff0' }, 0.42, 0.12, 0),
      ...macaw({ body: '#1a8cf0', first: '#1a8cf0', second: '#ffc41e', ends: '#1650c8' }, -0.42, -0.2, 0.3),
    ]);
    const each = (value: (i: number) => number) => new InstancedBufferAttribute(Float32Array.from({ length: pairs }, (_, i) => value(i)), 1);
    geometry.setAttribute('beat', each((i) => i * 1.73));
    geometry.setAttribute('party', each((i) => (i < calm ? 0 : 1)));
    geometry.setAttribute('wait', each((i) => 0.5 + (i - calm) * 0.3));
    const since = { value: 1000 };
    const way = { value: 1 };
    // The usual ones cross, and stay away for about as long again.
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const lap = reach * 4.4;
    const clock = moving(material, `
      float flap = sin(time * (11.0 + party * 4.0) + beat * 4.0 + step(position.x, 0.0) * 1.4);
      float spread = abs(wing);
      float along = party > 0.5
        ? (since - wait) * ${(settings.speed * 3.2).toFixed(2)}
        : mod(time * ${settings.speed.toFixed(2)} + beat * ${(lap / 3.1).toFixed(2)} + ${(reach * 0.9).toFixed(2)}, ${lap.toFixed(2)});
      float to = party > 0.5 ? way : (fract(beat * 3.7) > 0.5 ? 1.0 : -1.0);
      float size = instanceMatrix[0][0];
      transformed.y += spread * (0.34 * flap + 0.08);
      transformed.z *= 1.0 - 0.3 * spread * abs(flap);
      transformed.x *= to;
      transformed.x += to * (along - ${reach.toFixed(2)}) / size;
      transformed.y += (0.22 * sin(along * 0.7 + beat) - 0.05 * flap) / size;
      if (along < 0.0 || along > ${(reach * 2).toFixed(2)}) transformed = vec3(0.0, -9.0, 0.0);`,
    { uniforms: { since, way }, attributes: ['wing', 'beat', 'party', 'wait'] });
    const mesh = new InstancedMesh(geometry, material, pairs);
    mesh.frustumCulled = false;
    for (let i = 0; i < pairs; i++) {
      const size = settings.size * random(0.85, 1.1);
      // The first pair flies low, just in front of the boards, where a close camera sees it too. The others are higher and behind.
      // Tipped towards us, so that both wings show from the game's camera.
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).multiply(new Matrix4().makeRotationX(0.62))
        .setPosition(0, i ? settings.height + (i < calm ? 0 : random(-0.7, 0.9)) : settings.low, i ? fence - random(0.9, 2.4) : fence - 0.05));
    }
    mesh.count = calm;
    return {
      object: mesh,
      update(seconds) {
        clock.value += seconds;
        since.value += seconds;
        // The flock costs nothing while it is away.
        mesh.count = since.value < 0.5 + settings.flock * 0.3 + (reach * 2) / (settings.speed * 3.2) ? pairs : calm;
      },
      onScore(side) {
        since.value = 0;
        way.value = side === 'left' ? 1 : -1;
      },
    };
  },
});
