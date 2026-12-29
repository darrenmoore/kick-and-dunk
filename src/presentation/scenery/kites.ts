import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial } from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { moving, repeatable } from './shared/build.ts';

const TAIL_PIECES = 16;
/** How long a tail is, in seconds behind its kite, and in metres. */
const TAIL = { late: 1.5, long: 1.35 };
const BOWS = 4;
const PARTY = 4.2;
/** The circle they fly at a goal, in metres. */
const LOOP = 0.5;

/**
 * A diamond of four cloths, a ribbon behind it with bows on, and the string. `part` says how each point moves: 0 with the kite,
 * from 0 to 1 along the tail, and from 2 to 3 along the string.
 */
function kite(string: boolean): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const part: number[] = [];
  const put = (light: number, corners: readonly (readonly [number, number, number])[], own: 0 | 1) => {
    for (const [x, y, t] of corners) {
      position.push(x, y, own);
      color.push(light, light, light);
      part.push(t);
    }
  };
  // z says whether it takes the second colour.
  const [top, left, right, low, middle] = [[0, 0.56, 0], [-0.4, 0.1, 0], [0.4, 0.1, 0], [0, -0.62, 0], [0, 0.1, 0]] as const;
  put(1, [top, left, middle], 0);
  put(1, [top, middle, right], 1);
  put(0.9, [left, low, middle], 1);
  put(0.9, [middle, low, right], 0);
  const strip = (from: number, to: number, pieces: number, wide: number, own: (i: number) => 0 | 1) => {
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [from + ((to - from) * i) / pieces, from + ((to - from) * (i + 1)) / pieces];
      put(1, [[-wide, 0, a], [wide, 0, a], [wide, 0, b], [-wide, 0, a], [wide, 0, b], [-wide, 0, b]], own(i));
    }
  };
  strip(0.001, 1, TAIL_PIECES, 0.028, (i) => (i % 2 ? 1 : 0));
  for (let i = 1; i <= BOWS; i++) {
    const t = i / (BOWS + 0.2);
    put(1, [[0, 0, t], [-0.13, 0.075, t], [-0.13, -0.075, t], [0, 0, t], [0.13, -0.075, t], [0.13, 0.075, t]], i % 2 ? 1 : 0);
  }
  if (string) strip(2, 3, 10, 0.009, () => 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('part', new Float32BufferAttribute(part, 1));
  return geometry;
}

const CLOTHS = [['#ff2f6e', '#ffe04a'], ['#ffc21e', '#ff5a2e'], ['#8a3ae0', '#ff8ac0'], ['#ff6a1a', '#fff6e0'], ['#18b86a', '#ffe04a'], ['#ff3fa0', '#3fe0d8']] as const;

/** Kites with long tails, swooping over the beach on their strings. At a goal they all loop the loop. */
export default definePiece({
  label: 'Kites',
  startsAt: { y: 3.3, z: -2 },
  settings: {
    size: { kind: 'number', label: 'Size', default: 0.62, min: 0.2, max: 2, step: 0.02 },
    swoop: { kind: 'number', label: 'How far they swoop', default: 1, min: 0, max: 3, step: 0.1 },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const random = repeatable(9);
    const geometry = kite(quality === 'high');
    const many = (each: (i: number) => number, size: number) => new InstancedBufferAttribute(Float32Array.from({ length: standing.length * size }, (_, i) => each(i)), size);
    geometry.setAttribute('beat', many((i) => i * 2.37, 1));
    geometry.setAttribute('hand', many(() => random(-1.4, 1.4), 1));
    const seconds: number[] = standing.flatMap((_, i) => new Color((CLOTHS[i % CLOTHS.length] ?? CLOTHS[0])[1]).toArray());
    for (const [i, name] of (['otherR', 'otherG', 'otherB'] as const).entries()) geometry.setAttribute(name, many((n) => seconds[n * 3 + i] ?? 1, 1));
    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const since = { value: PARTY * 2 };
    const time = moving(material, `
      // Where the kite is now, or was a moment ago: every bit of the tail goes the way the kite went.
      float late = part < 1.5 ? part * ${TAIL.late.toFixed(2)} : 0.0;
      vec2 now = kiteAt(time - late, since - late);
      vec2 going = now - kiteAt(time - late - 0.08, since - late - 0.08);
      float big = instanceMatrix[0][0];
      if (position.z > 0.5) vColor.rgb = color.rgb * vec3(otherR, otherG, otherB);
      // It leans the way it goes, and always looks at us.
      float lean = 0.3 * sin((time - late) * 0.7 + beat) - 2.2 * clamp(going.x, -0.4, 0.4);
      mat2 upright = mat2(cos(lean), sin(lean), -sin(lean), cos(lean));
      vec3 to;
      if (part == 0.0) {
        to = vec3(now + upright * position.xy * big, 0.0);
      } else if (part < 1.5) {
        float wave = part * 9.0 - time * 3.0 + beat;
        vec2 hang = (upright * vec2(0.0, -0.6) + vec2(0.10 * part * sin(wave), -part * ${TAIL.long.toFixed(2)})) * big;
        vec2 along = normalize(going * 0.35 / big + vec2(0.16 * cos(wave), 0.32));
        to = vec3(now + hang + (vec2(along.y, -along.x) * position.x + along * position.y) * big, -0.02);
      } else {
        // The string, down to somebody on the beach. Those that only a tall screen shows have none, or it would hang there alone.
        float t = instanceMatrix[3].y > 4.3 ? 0.0 : part - 2.0;
        to = mix(vec3(now, -0.03), vec3(hand, 0.5 - instanceMatrix[3].y, -0.2), t) + vec3(position.x * big, -0.45 * sin(t * 3.1416), 0.0);
      }
      transformed = to / big;`, { uniforms: { since }, attributes: ['part', 'beat', 'hand', 'otherR', 'otherG', 'otherB'] });
    const before = material.onBeforeCompile.bind(material);
    const path = `
      vec2 kiteAt(float t, float s) {
        vec2 at = vec2(0.62 * sin(t * 0.55 + beat) + 0.24 * sin(t * 1.27 + beat * 2.0), 0.24 * sin(t * 0.83 + beat * 1.7) + 0.13 * sin(t * 1.9 + beat)) * ${settings.swoop.toFixed(2)};
        float turn = clamp((s - fract(beat) * 0.5) / ${(PARTY - 0.8).toFixed(2)}, 0.0, 1.0);
        float angle = turn * turn * (3.0 - 2.0 * turn) * ${(Math.PI * 6).toFixed(4)};
        return at + ${LOOP.toFixed(2)} * vec2(sin(angle), cos(angle) - 1.0);
      }`;
    material.onBeforeCompile = (shader, renderer) => {
      before(shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('void main() {', `${path}\nvoid main() {`);
    };
    const key = material.customProgramCacheKey();
    material.customProgramCacheKey = () => key + path;
    const mesh = new InstancedMesh(geometry, material, standing.length);
    mesh.frustumCulled = false;
    standing.forEach(({ x, y, z, size }, i) => {
      const big = size * settings.size;
      mesh.setMatrixAt(i, new Matrix4().makeScale(big, big, big).setPosition(x, y, z));
      mesh.setColorAt(i, new Color((CLOTHS[i % CLOTHS.length] ?? CLOTHS[0])[0]));
    });
    return {
      object: mesh,
      update(passed) {
        time.value += passed;
        since.value = Math.min(PARTY * 2, since.value + passed);
      },
      onScore: () => void (since.value = 0),
    };
  },
});
