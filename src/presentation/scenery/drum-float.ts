import {
  BoxGeometry, type BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, PlaneGeometry, SphereGeometry, TorusGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { farSide, halfWidthAt } from './shared/backdrop.ts';
import { toucan } from './shared/birds.ts';
import { wood } from './shared/boats.ts';
import { joined, mix, moving, toon } from './shared/build.ts';
import { DANCERS, dancer, SHOULDER } from './shared/dancers.ts';

const LONG = 5.0;
const DECK = 0.6;
const DEEP = 1.0;

/** What moves by itself: 0 nothing, 1 and 2 arms with drumsticks, 3 a drum's skin, 4 the plumes, 5 the toucan, 6 people,
 * 7 the dancer, 8 and 9 the dancer's arms. */
const kind = (geometry: BufferGeometry, value: number, beat = 0): BufferGeometry => {
  const { count } = geometry.getAttribute('position');
  geometry.setAttribute('kind', new Float32BufferAttribute(new Float32Array(count).fill(value), 1));
  return geometry.setAttribute('beat', new Float32BufferAttribute(new Float32Array(count).fill(beat), 1));
};

/** A tall drum, tipped towards us so that its skin shows, with laces round it. */
function drum(ink: string, second: string, big: number): BufferGeometry[] {
  const parts = [
    wood(new CylinderGeometry(0.23, 0.2, 0.36, 10), ink),
    wood(new CylinderGeometry(0.245, 0.245, 0.05, 10).translate(0, 0.18, 0), '#ffd23e'),
    wood(new CylinderGeometry(0.215, 0.215, 0.05, 10).translate(0, -0.17, 0), '#ffd23e'),
    wood(new CylinderGeometry(0.215, 0.215, 0.03, 10).translate(0, 0.2, 0), '#fff8e6'),
  ];
  // Only where they can be seen.
  for (let i = 0; i < 6; i++) {
    parts.push(wood(new PlaneGeometry(0.028, 0.34).rotateZ(i % 2 ? 0.3 : -0.3).translate(0, 0, 0.232).rotateY(((i - 2.5) / 12) * Math.PI * 2), second));
  }
  return parts.map((part) => part.scale(big, big, big).rotateX(0.42));
}

/** Where the dancer stands on the float, and how big. */
const STAR = { x: -1.8, y: DECK + 0.14, z: 0.14, size: 1.12 } as const;

/** Somebody dancing with their arms in the air, in a wide skirt and a crown of plumes. Each part with its `kind`. */
function star(gold: string, second: string): [BufferGeometry, number][] {
  const skin = '#a86a42';
  const parts: [BufferGeometry, number][] = dancer({ skin, shirt: '#17b8b0', shorts: second, hair: '#2a1a24', on: 'curls' })
    .filter((each) => !each.getAttribute('arm').getX(0)).map((each) => [each.deleteAttribute('arm'), 7]);
  const body = (geometry: BufferGeometry, ink: Parameters<typeof wood>[1]) => parts.push([wood(geometry, ink), 7]);
  body(new CylinderGeometry(0.11, 0.33, 0.2, 14).translate(0, 0.27, 0), second);
  body(new CylinderGeometry(0.115, 0.24, 0.13, 14).translate(0, 0.335, 0), gold);
  for (let i = 0; i < 9; i++) body(new SphereGeometry(0.062, 6, 4).translate(Math.cos((i / 8) * Math.PI) * 0.32, 0.175, Math.sin((i / 8) * Math.PI) * 0.32), i % 2 ? gold : '#fff3d6');
  body(new CylinderGeometry(0.155, 0.17, 0.065, 12).translate(0, 0.905, 0.005), gold);
  [0.24, 0.31, 0.37, 0.31, 0.24].forEach((long, i) => {
    const angle = (2 - i) * 0.4;
    body(new SphereGeometry(0.5, 7, 6).scale(0.13, long, 0.05).translate(0, long / 2, 0).rotateZ(angle).translate(-Math.sin(angle) * 0.1, 0.92, 0.05), [second, '#ffffff', '#17c4ba', '#ffffff', second][i] ?? second);
  });
  for (const way of [-1, 1] as const) {
    const lifted = (geometry: BufferGeometry, ink: string) => parts.push([wood(geometry.rotateZ(-way * 0.72).translate(way * 0.11, SHOULDER + 0.02, 0.03), ink), way < 0 ? 8 : 9]);
    lifted(new CylinderGeometry(0.034, 0.042, 0.34, 7).translate(0, 0.17, 0), skin);
    lifted(new SphereGeometry(0.05, 7, 5).translate(0, 0.36, 0), skin);
    lifted(new CylinderGeometry(0.052, 0.052, 0.05, 8).translate(0, 0.28, 0), gold);
    lifted(new ConeGeometry(0.085, 0.14, 8).rotateX(Math.PI).translate(0, 0.06, 0), second);
  }
  return parts;
}

/** The whole float along X, going to +X. The boards hide its wheels, so it has none. */
function float(cloth: string, second: string, gold: string): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const put = (part: BufferGeometry, what = 0, beat = 0) => parts.push(kind(part, what, beat));
  const half = LONG / 2;
  put(wood(new BoxGeometry(LONG, DECK - 0.2, DEEP).translate(0, 0.2 + (DECK - 0.2) / 2, 0), cloth));
  put(wood(new BoxGeometry(LONG + 0.16, 0.24, DEEP + 0.14).translate(0, DECK - 0.09, 0), gold));
  put(wood(new BoxGeometry(LONG, 0.02, DEEP).translate(0, DECK + 0.035, 0), cloth));
  // Round shells standing up along the edge, where they show above the boards.
  const shells = 16;
  const wide = LONG / shells / 2;
  for (let i = 0; i < shells; i++) {
    const x = (i + 0.5) * wide * 2 - half;
    const shell = (size: number, out: number) => new CircleGeometry(wide * size, 9, 0, Math.PI).translate(x, DECK - 0.02, DEEP / 2 + out);
    put(wood(shell(1, 0.05), i % 2 ? second : '#fff3d6'));
    put(wood(shell(0.5, 0.066), i % 2 ? '#fff3d6' : cloth));
  }

  // Four drummers behind their drums, and somebody dancing at the back.
  const drums = [['#ff2f86', '#fff3d6'], ['#17b8b0', '#ffe04a'], ['#7a3ad0', '#ffb0d6'], ['#ff7a1a', '#fff3d6']] as const;
  drums.forEach(([ink, laces], i) => {
    const x = -0.94 + i * 0.74;
    const who = DANCERS[i] ?? DANCERS[0];
    if (who) for (const each of dancer(who, '#ffffff')) {
      const arm = each.getAttribute('arm');
      const which = arm.getX(0);
      put(each.deleteAttribute('arm').scale(1.06, 1.06, 1.06).translate(x, DECK + 0.03, -0.18), which || 6, i * 0.7);
    }
    for (const part of drum(ink, laces, i % 2 ? 0.86 : 1)) put(part.translate(x, DECK + 0.27, 0.27), 3, i * 0.7);
  });
  for (const [each, what] of star(gold, second)) put(each.scale(STAR.size, STAR.size, STAR.size).translate(STAR.x, STAR.y, STAR.z), what);
  // Behind the dancer a wheel of plumes, as at the head of a parade.
  const plumes = [['#ff2f86', 1.02, 0], ['#ffcb22', 0.8, 0.04], ['#17c4ba', 0.58, 0.08]] as const;
  plumes.forEach(([ink, long, out], row) => {
    const many = 13 - row * 2;
    for (let i = 0; i < many; i++) {
      const angle = (i / (many - 1) - 0.5) * 2.9;
      put(wood(new SphereGeometry(0.5, 5, 5).scale(0.22 * long, long * 0.62, 0.05).translate(0, long * 0.62, 0).rotateZ(angle).translate(STAR.x, DECK + 0.62, -0.22 + out),
        mix(ink, '#ffffff', i % 2 ? 0.22 : 0)), 4, angle);
    }
  });
  put(wood(new CylinderGeometry(0.3, 0.36, 0.16, 14).translate(STAR.x, DECK + 0.08, 0.1), gold));

  // A giant toucan leads the way, on a nest of leaves.
  for (let i = 0; i < 9; i++) {
    put(wood(new SphereGeometry(0.5, 5, 4).scale(0.2, 0.75, 0.1).translate(0, 0.32, 0).rotateZ((i / 8 - 0.5) * 2.7).scale(0.8, 0.8, 0.8).translate(1.79, DECK + 0.02, 0.24 - (i % 2) * 0.5), i % 2 ? '#1fa84e' : '#5fd05a'), 0);
  }
  for (const each of toucan()) put(each.deleteAttribute('head').scale(1.26, 1.26, 1.26).translate(1.66, DECK + 0.06, 0), 5, 1);
  put(wood(new TorusGeometry(0.24, 0.05, 6, 14).rotateX(Math.PI / 2 - 0.25).translate(1.77, DECK + 0.63, 0), '#ff2f86'), 5, 1);
  return joined(parts);
}

/** Comes by behind the fence with drummers, a dancer and a giant toucan when somebody scores. Away the rest of the time. */
export default definePiece({
  label: 'Drum parade at a goal',
  settings: {
    cloth: { kind: 'color', label: 'Cloth', default: '#7a2fc8' },
    second: { kind: 'color', label: 'Second cloth', default: '#ff2f86' },
    gold: { kind: 'color', label: 'Gold', default: '#ffcb22' },
    size: { kind: 'number', label: 'Size', default: 0.88, min: 0.4, max: 2, step: 0.02 },
    seconds: { kind: 'number', label: 'Seconds to go by, stop included', default: 7.5, min: 2, max: 20, step: 0.5 },
    stop: { kind: 'number', label: 'Seconds it stops to dance', default: 2.6, min: 0, max: 8, step: 0.1 },
    stopAt: { kind: 'number', label: 'Where it stops, from the middle', default: 6.5, min: 0, max: 12, step: 0.1 },
    wait: { kind: 'number', label: 'Seconds after the goal', default: 1.5, min: 0, max: 5, step: 0.1 },
  },
  build({ arena, settings }) {
    const material = toon();
    material.side = DoubleSide;
    const time = moving(material, `
      float drums = time * 11.0 + beat;
      if (kind > 0.5 && kind < 2.5) {
        // Up, and down on the drum, one hand after the other.
        float hit = sin(drums + kind * 3.1416);
        float reach = position.z + 0.18;
        transformed.y += max(0.0, reach - 0.05) * (0.42 + 0.62 * hit);
      }
      if (kind > 2.5 && kind < 3.5) transformed.y += 0.014 * sin(drums * 2.0);
      if (kind > 3.5 && kind < 4.5) transformed.x += 0.07 * (position.y - ${(DECK + 0.5).toFixed(2)}) * sin(time * 5.5 + beat * 1.5);
      if (kind > 4.5 && kind < 5.5) {
        float up = position.y - ${DECK.toFixed(2)};
        transformed.x += up * 0.12 * sin(time * 5.5);
        transformed.y += up * 0.07 * abs(sin(time * 5.5));
      }
      if (kind > 5.5 && kind < 6.5 || kind > 0.5 && kind < 2.5) {
        transformed.y += 0.05 * abs(sin(time * 5.5 + beat));
        transformed.x += 0.05 * sin(time * 5.5 + beat) * (position.y - ${DECK.toFixed(2)});
      }
      if (kind > 6.5) {
        float beatNow = time * 5.5;
        if (kind > 7.5) {
          // Both arms wave from the shoulder, one after the other.
          float side = kind > 8.5 ? 1.0 : -1.0;
          vec2 shoulder = vec2(${STAR.x.toFixed(2)} + side * ${(0.11 * STAR.size).toFixed(3)}, ${(STAR.y + SHOULDER * STAR.size).toFixed(3)});
          float turn = 0.12 + 0.34 * sin(beatNow + side * 0.9);
          vec2 from = transformed.xy - shoulder;
          transformed.xy = shoulder + mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * from;
        }
        // Hips one way and shoulders the other, and the whole of them turning left and right.
        float hip = (transformed.y - ${(STAR.y + 0.3 * STAR.size).toFixed(3)}) / 0.24;
        transformed.x += (0.1 * exp(-hip * hip) - 0.03) * sin(beatNow);
        transformed.y += 0.06 * abs(sin(beatNow));
        float look = 0.42 * sin(beatNow * 0.5);
        vec2 stand = transformed.xz - vec2(${STAR.x.toFixed(2)}, ${STAR.z.toFixed(2)});
        transformed.xz = vec2(${STAR.x.toFixed(2)}, ${STAR.z.toFixed(2)}) + mat2(cos(look), -sin(look), sin(look), cos(look)) * stand;
      }
      transformed.y += 0.02 * sin(time * 5.5 + position.x * 0.6);`, { attributes: ['kind', 'beat'] });
    const mesh = new Mesh(float(settings.cloth, settings.second, settings.gold), material);
    mesh.frustumCulled = false;
    mesh.position.z = farSide(arena) - 0.12 - (DEEP / 2 + 0.1) * settings.size;
    mesh.visible = false;
    // A little further than it can be seen, whatever the screen.
    const reach = halfWidthAt(arena, mesh.position.z) * 0.8 + (LONG / 2) * settings.size;
    // Before it stops, and after.
    const [first, then] = [reach - settings.stopAt, reach + settings.stopAt];
    const drives = Math.max(0.5, settings.seconds - settings.stop);
    const whole = drives + settings.stop;
    // It comes in quickly, because she is looking at that end then.
    const leaves = (drives * first) / (first + then) + settings.stop;
    /** How far it has come after so many seconds. It slows down before it stops, and sets off gently. */
    const come = (seconds: number) => {
      const slowly = Math.min(1, seconds / (leaves - settings.stop));
      const away = Math.max(0, (seconds - leaves) / (whole - leaves));
      return first * (1 - (1 - slowly) ** 1.7) + then * away ** 1.35;
    };
    let gone = Infinity;
    let way = 1;
    return {
      object: new Group().add(mesh),
      update(seconds) {
        gone += seconds;
        time.value += seconds;
        const now = gone - settings.wait;
        mesh.visible = now > 0 && now < whole;
        if (mesh.visible) mesh.position.x = way * (come(now) - reach);
      },
      onScore(side) {
        // A second goal while it is still going by lets it carry on.
        if (gone < settings.wait + whole) return;
        gone = 0;
        // From the goal that was scored in.
        way = side === 'left' ? 1 : -1;
        mesh.scale.set(way * settings.size, settings.size, settings.size);
      },
    };
  },
});
