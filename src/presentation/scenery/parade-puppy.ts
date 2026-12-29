import { type BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { shared } from './shared/boats.ts';
import { joined, mix, moving } from './shared/build.ts';
import { diorama } from './shared/diorama.ts';
import { PUPPY_AT } from './shared/rooftops.ts';

const PARTY_SECONDS = 8;

/** What a point follows, all 0 for a point that only goes up and down with the rest. */
const FOLLOWS = ['ear', 'tail', 'head', 'lid', 'held'] as const;
type Follow = (at: Vector3) => Partial<Record<(typeof FOLLOWS)[number], number>>;

/** Shaded here, because nothing in the city below has a light on it: warm from the left, blue from below, and shiny on top. */
function part(geometry: BufferGeometry, ink: Color | string, follow: Follow = () => ({}), glossy = 1): BufferGeometry {
  const shape = shared(geometry.deleteAttribute('uv'));
  const [at, normal] = [shape.getAttribute('position'), shape.getAttribute('normal')];
  const color: number[] = [];
  const values: ReturnType<Follow>[] = [];
  const shine = new Vector3(-0.42, 0.72, 0.55).normalize();
  for (let i = 0; i < at.count; i++) {
    const n = new Vector3().fromBufferAttribute(normal, i);
    const { r, g, b } = new Color(ink)
      .lerp(new Color('#4a4a9c'), Math.max(0, 0.34 - n.y * 0.34 + n.x * 0.14) * 0.85)
      .lerp(new Color('#ffc890'), Math.max(0, -n.x) * 0.2)
      .lerp(new Color('#ffffff'), glossy * Math.max(0, n.dot(shine)) ** 10 * 0.75);
    color.push(r, g, b);
    values.push(follow(new Vector3().fromBufferAttribute(at, i)));
  }
  shape.setAttribute('color', new Float32BufferAttribute(color, 3));
  for (const name of FOLLOWS) shape.setAttribute(name, new Float32BufferAttribute(values.map((value) => value[name] ?? 0), 1));
  return shape.deleteAttribute('normal');
}

const ball = (x: number, y: number, z: number, rx: number, ry: number, rz: number, across = 11, down = 7) =>
  new SphereGeometry(1, across, down).scale(rx, ry, rz).translate(x, y, z);

/** Sits with one paw on a ball, its face to the match. About 15 metres high, standing on 0. */
function puppy({ fur, patch, collar }: { fur: string; patch: string; collar: string }): BufferGeometry {
  const pale = mix(fur, '#ffffff', 0.7);
  const dark = '#33203c';
  const nods: Follow = () => ({ head: 1 });
  const parts = [
    part(ball(0, 4.9, -0.6, 4.7, 5, 4, 14, 9), fur),
    part(ball(0, 4.5, 1.1, 3.1, 3.9, 2.9), pale),
    part(ball(4.7, 1.7, 0.4, 2, 1.8, 2.8, 10, 7), fur),
    part(ball(-4.5, 1.7, 0.4, 2, 1.8, 2.8, 10, 7), fur),
    part(ball(2.5, 1.2, 3.7, 1.7, 1.25, 2, 10, 7), pale),
    part(ball(-3.2, 4.2, 3.9, 1.35, 2.5, 1.35, 10, 7).rotateZ(-0.12), fur),
    part(ball(0, 0, 0, 0.95, 2.6, 0.95, 9, 7).rotateZ(-0.75).translate(6.2, 4.2, -1.6), patch, ({ x }) => ({ tail: Math.max(0, x - 4.6) })),
    part(new TorusGeometry(3.1, 0.62, 5, 16).rotateX(Math.PI / 2 - 0.12).translate(0, 8.3, 0.3), collar),
    part(ball(0, 7.4, 3.8, 0.95, 0.95, 0.4, 10, 6), '#ffd23e'),
    // Its ball.
    part(ball(-4.5, 2.2, 5, 2.25, 2.25, 2.25, 11, 8), '#ff8a2a'),
    part(new TorusGeometry(2.25, 0.14, 3, 14).translate(-4.5, 2.2, 5), dark, undefined, 0),
    part(new TorusGeometry(2.25, 0.14, 3, 14).rotateY(1.25).rotateZ(0.3).translate(-4.5, 2.2, 5), dark, undefined, 0),
    part(new TorusGeometry(2.25, 0.14, 3, 14).rotateX(1.35).translate(-4.5, 2.2, 5), dark, undefined, 0),
    // Its head.
    part(ball(0, 11.7, 0.9, 4.5, 4, 3.9, 16, 11), fur, nods),
    part(ball(1.75, 12.3, 2.3, 2.1, 2.3, 2.5, 12, 8), patch, nods),
    part(ball(0, 10.3, 3.9, 2.35, 1.65, 1.6, 12, 8), pale, nods),
    part(ball(0, 11.3, 5.35, 0.95, 0.68, 0.55, 10, 6), dark, nods),
    part(ball(0, 9, 4.35, 0.95, 1.05, 0.5, 9, 6), '#ff6f8e', nods, 0),
  ];
  for (const way of [-1, 1]) {
    parts.push(part(ball(way * 4.4, 11.3, 0.9, 1.25, 3.3, 1.5, 9, 8).rotateZ(way * 0.02), patch, ({ y }) => ({ head: 1, ear: way * Math.max(0, 14.2 - y) })));
    const eye = 12.4;
    const shuts: Follow = ({ y }) => ({ head: 1, lid: y - eye });
    parts.push(
      part(ball(way * 1.7, eye, 4.5, 0.72, 1, 0.4, 10, 7), dark, shuts, 0),
      part(ball(way * 1.7 - 0.24, eye + 0.4, 4.85, 0.27, 0.32, 0.14, 7, 5), '#ffffff', shuts, 0),
    );
    // A rope from its collar to whoever holds it, further down in the picture.
    const [from, to] = [new Vector3(way * 3, 8.1, 0.6), new Vector3(way * 13.2 - 0.4, 4.7, 4.5)];
    const long = from.distanceTo(to);
    const rope = new CylinderGeometry(0.16, 0.16, long, 4, 6, true).rotateZ(Math.atan2(to.y - from.y, to.x - from.x) - Math.PI / 2);
    rope.translate((from.x + to.x) / 2, (from.y + to.y) / 2, 3);
    parts.push(part(rope, '#fff4dc', ({ x }) => ({ held: Math.min(1, Math.max(0, (Math.abs(x) - 3) / 10)) }), 0));
  }
  return joined(parts);
}

/** A huge balloon from a parade that lives on a roof: a puppy that breathes, blinks and wags, and leaps on its ropes at a goal. */
export default definePiece({
  label: 'Balloon puppy',
  settings: {
    fur: { kind: 'color', label: 'Puppy', default: '#ffd9a0' },
    patch: { kind: 'color', label: 'Ears and patch', default: '#e0793e' },
    collar: { kind: 'color', label: 'Collar', default: '#ff4a5a' },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.4, max: 2.5, step: 0.05 },
  },
  build({ arena, settings }) {
    const material = new MeshBasicMaterial({ vertexColors: true });
    const joy = { value: 0 };
    const time = moving(material, `
      float blink = step(3.75, mod(time, 3.9)) * (1.0 - joy);
      transformed.y -= lid * 0.9 * blink;
      float beat = time * 4.4;
      float leap = joy * abs(sin(beat));
      // Flat when it lands, long in the air.
      float squash = 1.0 + 0.012 * sin(time * 1.6) + joy * (0.16 * abs(sin(beat)) - 0.08);
      transformed.y *= mix(squash, 1.0, held);
      transformed.x *= mix(1.0 / sqrt(squash), 1.0, held);
      // Its head goes from side to side.
      float tilt = head * (0.05 * sin(time * 0.9) + 0.09 * joy * sin(beat));
      transformed.x -= tilt * (transformed.y - 8.5);
      transformed.y += tilt * transformed.x;
      transformed.x += ear * (0.05 * sin(time * 1.6) + joy * (0.16 + 0.34 * abs(cos(beat))));
      transformed.y += abs(ear) * joy * 0.5 * abs(cos(beat));
      transformed.y += tail * sin(time * mix(5.0, 17.0, joy)) * 0.45;
      transformed.x += (1.0 - held) * 0.02 * transformed.y * sin(time * 0.7);
      transformed.y += (1.0 - held) * (0.25 * (1.0 + sin(time * 1.1)) + 3.4 * leap);`, { uniforms: { joy }, attributes: FOLLOWS });
    const mesh = new Mesh(puppy(settings), material);
    mesh.scale.setScalar(settings.size);
    mesh.position.set(PUPPY_AT.x, PUPPY_AT.y, -PUPPY_AT.away);
    mesh.frustumCulled = false;
    let since = 99;
    return {
      object: diorama(arena).add(mesh),
      update(seconds) {
        time.value += seconds;
        since += seconds;
        joy.value = Math.min(1, since / 0.4) * Math.min(1, Math.max(0, (PARTY_SECONDS - since) / 1.5));
        // Lit up from inside, as such balloons are at night.
        material.color.setScalar(1 + 0.22 * joy.value);
      },
      onScore: () => void (since = 0),
    };
  },
});
