import {
  BufferGeometry, CatmullRomCurve3, Color, ConeGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector2, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { shared, wood } from './shared/boats.ts';
import { atPlaces, joined, mix, moving, ORDER, placeMatrix, repeatable, toon } from './shared/build.ts';

/** The middle of the head, above the water. */
const HEAD = { x: 0, y: 0.82, z: 0.08 };
/** It looks up a little, to where the match is. */
const LOOKS_UP = -0.16;
/** Where an ear joins the head. */
const HINGE = 0.36;
const DROPS = 130;
const RINGS = 4;
/** Seconds a drop is in the air. */
const FLIGHT = 1.7;
const PARTY_SECONDS = 3.6;
/** A small puff of water now and then, so that there is something to wait for. */
const PUFF = { every: 13, seconds: 0.5, first: 4 };
const BLINK = { every: 3.7, seconds: 0.14 };

/** What a point follows, all 0 for a point that stays. */
const FOLLOWS = ['ear', 'trunk', 'liftX', 'liftY', 'liftZ', 'lid', 'tail'] as const;
type Follow = (at: Vector3) => Partial<Record<(typeof FOLLOWS)[number], number>>;

function part(geometry: BufferGeometry, ink: Color | string, follow: Follow = () => ({})): BufferGeometry {
  const plain = wood(geometry, ink);
  const at = plain.getAttribute('position');
  const values = Array.from({ length: at.count }, (_, i) => follow(new Vector3().fromBufferAttribute(at, i)));
  for (const name of FOLLOWS) plain.setAttribute(name, new Float32BufferAttribute(values.map((value) => value[name] ?? 0), 1));
  return plain;
}

const ball = (x: number, y: number, z: number, rx: number, ry: number, rz: number, across = 12, down = 8) =>
  new SphereGeometry(1, across, down).scale(rx, ry, rz).translate(x, y, z);

const path = (points: readonly (readonly [number, number, number])[]) => new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
// From the face to the tip: curled up beside it to say hello, and high in the air for the shower.
const RESTING = path([[0, 0, 0.36], [0, -0.2, 0.55], [-0.12, -0.36, 0.64], [-0.34, -0.33, 0.66], [-0.47, -0.12, 0.62], [-0.44, 0.06, 0.6]]);
const RAISED = path([[0, 0, 0.36], [0, 0.0, 0.6], [0, 0.24, 0.78], [-0.02, 0.55, 0.74], [-0.05, 0.82, 0.62], [-0.08, 0.98, 0.5]]);

const RINGS_OF_TRUNK = 16;
const ROUND = 8;

/** Rings along a path, thick to thin, with a wider lip at the end. */
function trunk(along: CatmullRomCurve3): Vector3[][] {
  return Array.from({ length: RINGS_OF_TRUNK + 1 }, (_, i) => {
    const t = i / RINGS_OF_TRUNK;
    const middle = along.getPoint(t);
    const way = along.getTangent(t);
    const out = new Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize();
    const up = new Vector3().crossVectors(way, out);
    const radius = i === RINGS_OF_TRUNK ? 0.085 : 0.155 - 0.09 * t ** 0.8;
    return Array.from({ length: ROUND }, (_, j) => {
      const angle = (j / ROUND) * Math.PI * 2;
      return middle.clone().addScaledVector(out, Math.cos(angle) * radius).addScaledVector(up, Math.sin(angle) * radius);
    });
  });
}

function trunkShape(ink: Color, fold: Color): BufferGeometry {
  const [low, high] = [trunk(RESTING), trunk(RAISED)];
  const position: number[] = [];
  const color: number[] = [];
  const extra: Record<'trunk' | 'liftX' | 'liftY' | 'liftZ', number[]> = { trunk: [], liftX: [], liftY: [], liftZ: [] };
  for (let i = 0; i < RINGS_OF_TRUNK; i++) {
    const paint = i % 3 === 2 ? fold : ink;
    for (let j = 0; j < ROUND; j++) {
      const next = (j + 1) % ROUND;
      for (const [ring, k] of [[i, j], [i, next], [i + 1, j], [i, next], [i + 1, next], [i + 1, j]] as const) {
        const [a, b] = [low[ring]?.[k], high[ring]?.[k]];
        if (!a || !b) continue;
        position.push(a.x, a.y, a.z);
        color.push(paint.r, paint.g, paint.b);
        extra.trunk.push(ring / RINGS_OF_TRUNK);
        extra.liftX.push(b.x - a.x);
        extra.liftY.push(b.y - a.y);
        extra.liftZ.push(b.z - a.z);
      }
    }
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3));
  shape.computeVertexNormals();
  shape.setAttribute('color', new Float32BufferAttribute(color, 3));
  for (const name of FOLLOWS) {
    const values = name in extra ? extra[name as keyof typeof extra] : new Array<number>(position.length / 3).fill(0);
    shape.setAttribute(name, new Float32BufferAttribute(values, 1));
  }
  return shared(shape);
}

/** Side on, with its face turned to us. */
function elephant(skin: string, ears: string, flower: string): BufferGeometry {
  const ink = new Color(skin);
  const fold = mix(skin, '#3a2f7a', 0.22);
  const head = [
    part(ball(0, 0, 0, 0.43, 0.42, 0.4, 16, 11), ink),
    part(ball(-0.15, 0.27, 0.03, 0.24, 0.21, 0.24, 10, 7), ink),
    part(ball(0.15, 0.27, 0.03, 0.24, 0.21, 0.24, 10, 7), ink),
    // Seen when the trunk goes up.
    part(ball(0, -0.2, 0.3, 0.15, 0.13, 0.12, 9, 6), '#d8506c'),
    trunkShape(ink, fold),
  ];
  for (const way of [-1, 1]) {
    const flap: Follow = ({ x }) => ({ ear: way * Math.max(0, Math.abs(x) - HINGE) });
    head.push(
      part(ball(way * 0.68, 0.06, -0.08, 0.4, 0.46, 0.055, 14, 8), fold, flap),
      part(ball(way * 0.69, 0.04, -0.04, 0.29, 0.35, 0.04, 12, 6), ears, flap),
    );
    const eye = 0.1;
    const shut: Follow = ({ y }) => ({ lid: y - eye });
    head.push(
      part(ball(way * 0.23, eye, 0.345, 0.075, 0.1, 0.05, 10, 7), '#2a1c3c', shut),
      part(ball(way * 0.23 - 0.022, eye + 0.036, 0.392, 0.027, 0.032, 0.014, 7, 5), '#ffffff', shut),
      part(ball(way * 0.3, -0.075, 0.3, 0.07, 0.048, 0.04, 8, 5), mix(skin, ears, 0.85)),
    );
  }
  // A water lily that came up with it.
  for (const [count, lean, tall] of [[7, 1.05, 0.2], [5, 0.5, 0.2]] as const) {
    for (let i = 0; i < count; i++) {
      head.push(part(new ConeGeometry(0.055, tall, 4, 1, true).scale(1, 1, 0.5).translate(0, tall / 2, 0).rotateX(lean)
        .rotateY((i / count) * Math.PI * 2).rotateZ(-0.35).translate(0.17, 0.45, 0.1), i % 2 ? flower : mix(flower, '#ffffff', 0.45)));
    }
  }
  head.push(part(ball(0.18, 0.49, 0.1, 0.045, 0.05, 0.045, 6, 4), '#ffd23e'));
  const whole = joined(head).rotateX(LOOKS_UP).translate(HEAD.x, HEAD.y, HEAD.z);

  const body = [
    part(ball(0.78, 0.3, -0.16, 0.8, 0.56, 0.48, 20, 12), ink),
  ];
  // Its tail, with a brush at the end.
  const wag: Follow = ({ x }) => ({ tail: Math.max(0, x - 1.45) });
  body.push(
    part(new ConeGeometry(0.06, 0.46, 6, 3).rotateZ(-0.8).translate(1.58, 0.66, -0.16), fold, wag),
    part(ball(1.75, 0.84, -0.16, 0.065, 0.085, 0.06, 7, 5), '#4a3a6a', wag),
  );
  return joined([whole, ...body]);
}

/** A happy elephant in the river. It flaps its ears and blows a little water about, and at a goal it makes a fountain. */
export default definePiece({
  label: 'Bathing elephant',
  startsAt: { x: 2, z: -1.3 },
  settings: {
    skin: { kind: 'color', label: 'Skin', default: '#8fa9ee' },
    ears: { kind: 'color', label: 'Inside its ears', default: '#ff9fc0' },
    flower: { kind: 'color', label: 'Water lily', default: '#ff5fa8' },
    water: { kind: 'color', label: 'Water it blows', default: '#a8dcff' },
    high: { kind: 'number', label: 'How high the fountain goes', default: 1.9, min: 0.3, max: 4, step: 0.1 },
  },
  build({ arena, places, settings }) {
    const standing = fromFence(arena, places);
    const raise = { value: 0 };
    const joy = { value: 0 };
    const lids = { value: 0 };
    const skin = toon();
    skin.side = DoubleSide;
    const time = moving(skin, `
      float who = instanceMatrix[3].x;
      float flap = 0.32 + 0.16 * sin(time * 1.5 + who) + joy * (0.18 + 0.5 * sin(time * 11.0));
      transformed.z += abs(ear) * sin(flap);
      transformed.x -= ear * (1.0 - cos(flap));
      float up = clamp(raise, 0.0, 1.0);
      transformed += vec3(liftX, liftY, liftZ) * up;
      // Its light was worked out for a trunk that hangs down.
      vNormal = normalize(mix(vNormal, vec3(vNormal.x, 0.3, 0.75), up * step(0.001, trunk)));
      transformed.x += trunk * trunk * (0.05 * sin(time * 1.2 + who) + 0.04 * joy * sin(time * 7.0));
      transformed.y += trunk * trunk * 0.04 * sin(time * 1.7 + who) - lid * lids;
      transformed.z += tail * 0.5 * sin(time * 2.6 + who);
      transformed.y += 0.025 * sin(time * 1.1 + who) + joy * 0.05 * sin(time * 8.0);`,
    { uniforms: { raise, joy, lids }, attributes: FOLLOWS });
    const animals = atPlaces(elephant(settings.skin, settings.ears, settings.flower), skin, standing);

    const random = repeatable(7);
    const tip = RAISED.getPoint(1).applyAxisAngle(new Vector3(1, 0, 0), LOOKS_UP).add(new Vector3(HEAD.x, HEAD.y, HEAD.z));
    const from: number[] = [];
    const luck: number[] = [];
    for (const place of standing) {
      const at = placeMatrix(place);
      const mouth = tip.clone().applyMatrix4(at);
      const middle = new Vector3(0.6, 0, 0).applyMatrix4(at);
      for (let i = 0; i < RINGS; i++) {
        from.push(middle.x, 0.045, middle.z, place.size);
        luck.push(i / RINGS, 0, 0, 1);
      }
      for (let i = 0; i < DROPS; i++) {
        from.push(mouth.x, mouth.y, mouth.z, place.size);
        const angle = random(0, Math.PI * 2);
        const out = Math.sqrt(random(0, 1));
        luck.push((i + random(0, 1)) / DROPS, Math.cos(angle) * out, Math.sin(angle) * out, 0);
      }
    }
    const quad = new PlaneGeometry(2, 2);
    const shape = new InstancedBufferGeometry();
    shape.index = quad.index;
    shape.setAttribute('position', quad.getAttribute('position'));
    shape.setAttribute('from', new InstancedBufferAttribute(new Float32Array(from), 4));
    shape.setAttribute('luck', new InstancedBufferAttribute(new Float32Array(luck), 4));
    shape.instanceCount = from.length / 4;
    /** When the last shower began and ends. */
    const shower = new Vector2(-100, -100);
    const strength = { value: 1 };
    const water = new Mesh(shape, new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { time, shower: { value: shower }, strength, high: { value: settings.high }, ink: { value: new Color(settings.water) } },
      vertexShader: `
        attribute vec4 from, luck;
        uniform vec2 shower;
        uniform float time, strength, high;
        varying vec2 at;
        varying vec2 look;
        void main() {
          at = position.xy;
          if (luck.w > 0.5) {
            // A ring that grows on the water and dies away.
            float age = fract(time * 0.16 + luck.x);
            vec2 wide = vec2(1.75, 0.8) * (0.55 + 0.5 * age) * from.w;
            look = vec2(1.0, smoothstep(0.0, 0.2, age) * (1.0 - age));
            gl_Position = projectionMatrix * viewMatrix * vec4(from.xyz + vec3(position.x * wide.x, 0.0, -position.y * wide.y), 1.0);
            return;
          }
          float age = fract(time / ${FLIGHT.toFixed(2)} + luck.x) * ${FLIGHT.toFixed(2)};
          float born = time - age;
          float shown = step(shower.x, born) * step(born, shower.y);
          // Fast enough to get that high, then down again on every side.
          float fall = 8.0 * high * strength / (${FLIGHT.toFixed(2)} * ${FLIGHT.toFixed(2)}) * 1.35;
          float speed = sqrt(2.0 * fall * high * strength) * (0.86 + 0.14 * luck.y);
          vec3 middle = from.xyz + from.w * vec3((luck.y * 0.62 - 0.08) * age * strength, speed * age - 0.5 * fall * age * age, luck.z * 0.4 * age * strength);
          float size = from.w * shown * (0.035 + 0.045 * abs(luck.z)) * (0.7 + 0.5 * age);
          look = vec2(0.0, step(0.05, middle.y));
          gl_Position = projectionMatrix * (viewMatrix * vec4(middle, 1.0) + vec4(position.xy * size, 0.0, 0.0));
          if (shown <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: `
        uniform vec3 ink;
        varying vec2 at;
        varying vec2 look;
        void main() {
          float away = length(at);
          vec4 drop = vec4(mix(ink, vec3(1.0), smoothstep(0.6, 0.1, length(at - vec2(-0.25, 0.3)))), smoothstep(1.0, 0.75, away) * 0.92);
          vec4 ring = vec4(ink, smoothstep(0.80, 0.90, away) * smoothstep(1.0, 0.92, away) * 0.6);
          gl_FragColor = look.x > 0.5 ? ring : drop;
          gl_FragColor.a *= look.y;
          #include <colorspace_fragment>
        }`,
    }));
    water.frustumCulled = false;
    water.renderOrder = ORDER.behindFence;

    let party = 0;
    let untilPuff: number = PUFF.first;
    let puffing = 0;
    function blow(seconds: number, much: number) {
      strength.value = much;
      // It lifts its trunk first.
      shower.set(time.value + 0.22, time.value + 0.22 + seconds);
    }
    return {
      object: new Group().add(animals, water),
      update(seconds) {
        time.value += seconds;
        party = Math.max(0, party - seconds);
        puffing = Math.max(0, puffing - seconds);
        untilPuff -= seconds;
        if (untilPuff <= 0) {
          untilPuff = PUFF.every;
          if (!party) {
            puffing = PUFF.seconds + 0.6;
            blow(PUFF.seconds, 0.3);
          }
        }
        const soon = Math.min(1, seconds * 9);
        raise.value += ((party || puffing ? 1 : 0) - raise.value) * soon;
        joy.value += ((party ? 1 : 0) - joy.value) * soon;
        // Eyes nearly shut with joy at a goal, and a blink now and then.
        const blink = time.value % BLINK.every < BLINK.seconds ? 0.92 : 0;
        lids.value = Math.max(blink, joy.value * 0.55);
      },
      onScore() {
        party = PARTY_SECONDS;
        blow(PARTY_SECONDS - 0.5, 1);
      },
    };
  },
});
