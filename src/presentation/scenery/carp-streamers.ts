import {
  BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, SphereGeometry, Vector3,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, fromFence, halfWidthAt } from './shared/backdrop.ts';
import { gustAt } from './shared/blossom.ts';
import { atPlaces, drawn, joined, moving, painted, toon } from './shared/build.ts';

const RINGS = 14;
const ROUND = 8;
/** Of one carp, before its size: metres from its mouth to the tip of its tail. */
const LONG = 1.5;
/** How long those on a pole stay wild after a score, in seconds. */
const LEAP = 4;
/** The shoal waits until most of the confetti is on the ground, or nobody would see it. Then the seconds each takes to cross. */
const SHOAL_AFTER = 2.2;
const CROSSES = 2.3;
/** Between the first of the shoal and the last. */
const SHOAL_LONG = 1.3;
const ALL_OVER = SHOAL_AFTER + SHOAL_LONG + CROSSES;
/** The circle one swims round its pole, in metres. */
const LOOP = 0.74;

/** Half as high as the carp, from its mouth (0) to the tip of its tail (1). The tail is a wide fork. */
const girth = (t: number) => (t < 0.76 ? 0.2 * (0.8 + 0.5 * Math.sin(Math.min(1, t / 0.7) * Math.PI) - 0.28 * t) : 0.075 + (t - 0.76) * 0.85);

function carp(): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= RINGS; i++) {
    const t = i / RINGS;
    const high = girth(t);
    const wide = t < 0.76 ? high * 0.72 : 0.02;
    for (let j = 0; j <= ROUND; j++) {
      const angle = (j / ROUND) * Math.PI * 2;
      position.push(t * LONG, Math.cos(angle) * high, Math.sin(angle) * wide);
      uv.push(t, j <= ROUND / 2 ? 1 - (j / ROUND) * 2 : (j / ROUND) * 2 - 1);
      if (i < RINGS && j < ROUND) {
        const a = i * (ROUND + 1) + j;
        index.push(a, a + ROUND + 1, a + 1, a + 1, a + ROUND + 1, a + ROUND + 2);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** One side of a carp, head at the left, back at the top. White and grey: each one is given its own colour. */
const cloth = () => drawn(512, 192, (pen) => {
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 0, 512, 192);
  const scale = (x: number, y: number, ink: string) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(x, y, 17, -Math.PI / 2, Math.PI / 2);
    pen.fill();
    pen.strokeStyle = '#ffffff';
    pen.lineWidth = 3.5;
    pen.stroke();
  };
  for (let column = 14; column >= 0; column--) {
    for (let y = 0; y < 150; y += 28) scale(128 + column * 19, y + (column % 2 ? 14 : 0), column % 3 ? '#b4b4b4' : '#969696');
  }
  pen.fillStyle = '#ffffff';
  pen.fillRect(0, 150, 512, 42);
  pen.fillStyle = '#b8b8b8';
  pen.fillRect(0, 0, 118, 60);
  pen.fillRect(0, 0, 14, 192);
  pen.beginPath();
  pen.arc(84, 60, 34, 0, Math.PI);
  pen.fill();
  // The eye, looking ahead and pleased.
  for (const [r, ink] of [[27, '#ffffff'], [18, '#202020'], [6, '#ffffff']] as const) {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(r === 6 ? 56 : 62, r === 6 ? 62 : 70, r, 0, 7);
    pen.fill();
  }
  // A fin, and stripes along the tail.
  pen.fillStyle = '#9c9c9c';
  pen.beginPath();
  pen.moveTo(140, 118);
  pen.quadraticCurveTo(200, 128, 222, 176);
  pen.quadraticCurveTo(160, 172, 140, 118);
  pen.fill();
  for (let y = 0; y < 192; y += 24) pen.fillRect(404, y, 108, 13);
});

/** Carp made of cloth, swimming in the wind on their poles. When somebody scores, they loop the loop and a shoal leaps by. */
export default definePiece({
  label: 'Carp streamers',
  startsAt: { x: -11, z: -1.4 },
  settings: {
    height: { kind: 'number', label: 'Height of the pole', default: 3.9, min: 2, max: 9, step: 0.1 },
    onOne: { kind: 'number', label: 'Carp on a pole', default: 3, min: 1, max: 5, step: 1 },
    shoal: { kind: 'number', label: 'Carp that leap by', default: 7, min: 0, max: 12, step: 1 },
    first: { kind: 'color', label: 'First carp', default: '#3a4a86' },
    second: { kind: 'color', label: 'Second carp', default: '#ff4f45' },
    third: { kind: 'color', label: 'Third carp', default: '#2fa6e8' },
    fourth: { kind: 'color', label: 'Fourth carp', default: '#ffb02e' },
    pole: { kind: 'color', label: 'Pole', default: '#fff3df' },
  },
  build({ arena, places, settings, quality }) {
    const standing = fromFence(arena, places);
    const { height } = settings;
    const inks = [settings.first, settings.second, settings.third, settings.fourth].map((ink) => new Color(ink));
    const swimmers: { at: Vector3; size: number; wait: number; free: number }[] = [];
    for (const place of standing) {
      for (let i = 0; i < settings.onOne; i++) {
        const y = height - 0.28 - i * 0.56;
        swimmers.push({ at: new Vector3(place.x + 0.05, place.y + y * place.size, place.z), size: (1.02 - i * 0.14) * place.size, wait: 0.15 + i * 0.22, free: 0 });
      }
    }
    const shoal = quality === 'low' ? Math.min(3, settings.shoal) : settings.shoal;
    for (let i = 0; i < shoal; i++) {
      // Behind the lanterns, one after the other, never over the pitch.
      swimmers.push({ at: new Vector3(0, 2.0 + (i % 3) * 0.16, farSide(arena) - 0.35 - (i % 3) * 0.3), size: 1.05 + (i % 2) * 0.3, wait: SHOAL_AFTER + (i / shoal) * SHOAL_LONG, free: 1 });
    }

    const geometry = carp();
    geometry.setAttribute('wait', new InstancedBufferAttribute(Float32Array.from(swimmers, ({ wait }) => wait), 1));
    geometry.setAttribute('free', new InstancedBufferAttribute(Float32Array.from(swimmers, ({ free }) => free), 1));
    geometry.setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(swimmers, (_, i) => i * 1.9), 1));
    const material = new MeshBasicMaterial({ map: cloth(), side: DoubleSide });
    const since = { value: ALL_OVER };
    const way = { value: 1 };
    const reach = halfWidthAt(arena, farSide(arena)) * 0.62 + LONG;
    // Each point of a carp follows the way its mouth went, so that it bends like a fish and not like a stick.
    const time = moving(material, `
      float back = position.x;
      float gone = clamp((since - wait) / mix(${(LEAP * 0.62).toFixed(2)}, ${CROSSES.toFixed(2)}, free), 0.0, 1.0);
      float ease = gone * gone * (3.0 - 2.0 * gone);
      float wild = since < ${LEAP.toFixed(1)} ? 1.0 - since / ${LEAP.toFixed(1)} : 0.0;
      float gust = ${gustAt('instanceMatrix[3].x')} * (1.0 - free);
      vec2 along;
      vec2 ahead;
      vec2 up;
      if (free < 0.5) {
        // Twice round, then on until its tail is off the circle too, while the wind takes it back to its pole.
        const float round = ${(Math.PI * 4 * LOOP).toFixed(4)};
        float swam = ease * (round + ${LONG.toFixed(1)});
        float swum = swam - back;
        float turned = clamp(swum, 0.0, round) / ${LOOP.toFixed(3)};
        along = ${LOOP.toFixed(3)} * vec2(-sin(turned), cos(turned) - 1.0);
        along.x += max(-swum, 0.0) - max(swum - round, 0.0) + max(swam - round, 0.0);
        ahead = vec2(-cos(turned), -sin(turned));
        // One rule for the whole fish, so it is upside down under its pole. Turning only some of it would pinch it in two.
        up = vec2(ahead.y, -ahead.x);
        along.y -= (1.0 - wild) * (1.0 - 0.85 * gust) * back * back * (0.07 + 0.035 * sin(time * 0.8 + beat));
      } else {
        float swum = gone * ${(reach * 2).toFixed(2)} - back;
        float leap = swum * 1.15 + beat;
        along = vec2(way * (swum - ${reach.toFixed(2)}), 0.62 * sin(leap));
        ahead = normalize(vec2(way, 0.62 * 1.15 * cos(leap)));
        up = vec2(-ahead.y, ahead.x) * way;
      }
      float ripple = back * (0.075 + 0.05 * wild + 0.035 * gust) * sin(back * 4.6 - time * (3.4 + 5.0 * free) + beat);
      transformed = vec3(along + up * (position.y + ripple), position.z + 0.6 * ripple);
      if (free > 0.5 && (gone <= 0.0 || gone >= 1.0)) transformed = vec3(0.0);`,
    { uniforms: { since, way }, attributes: ['wait', 'free', 'beat'] });
    const mesh = new InstancedMesh(geometry, material, swimmers.length);
    mesh.frustumCulled = false;
    swimmers.forEach(({ at, size }, i) => {
      mesh.setMatrixAt(i, new Matrix4().makeScale(size, size, size).setPosition(at));
      mesh.setColorAt(i, inks[(i + (i >= settings.onOne * standing.length ? 1 : 0)) % inks.length] ?? new Color());
    });

    const pole = joined([
      painted(new CylinderGeometry(0.035, 0.06, height, 8).translate(0, height / 2, 0), settings.pole),
      painted(new SphereGeometry(0.09, 10, 8).translate(0, height + 0.06, 0), '#ffc83d'),
    ]);
    const object = new Group();
    object.add(atPlaces(pole, toon(), standing), mesh);
    return {
      object,
      update(seconds) {
        time.value += seconds;
        since.value = Math.min(ALL_OVER, since.value + seconds);
        // The shoal comes last in the list, and costs nothing while it is away.
        mesh.count = since.value > SHOAL_AFTER && since.value < ALL_OVER ? swimmers.length : settings.onOne * standing.length;
      },
      onScore(side) {
        since.value = 0;
        way.value = side === 'left' ? 1 : -1;
      },
    };
  },
});
