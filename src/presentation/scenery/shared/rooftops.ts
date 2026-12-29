import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, Vector3 } from 'three';
import { FACE, type Faces, round, type Spot } from './diorama.ts';

/** What the city itself can draw, and the colours it is drawn in. */
export interface Builder {
  faces: Faces;
  lamp: Color;
  /** A whole house with a flat roof of this colour. Things on it stand at the height that comes back. */
  house(place: { x0: number; x1: number; away: number; deep: number; top: number; wall: string; kind: number; roof: Color }): number;
  waterTower(x: number, y: number, away: number, size: number): void;
}

/** One roof to put things on: `at` turns shares, from left to right and from front to back, into a place on it. */
interface Stage { build: Builder; roof: Color; y: number; size: number; at(across: number, back: number): readonly [x: number, z: number] }

interface Roof { from: number; to: number; row: 0 | 1; top: number; wall: string; kind: number; roof: string; put(stage: Stage): void }

const WHITE = new Color('#ffffff');
const SKIN = ['#f2c39a', '#8a5638', '#d99a68', '#6b412d', '#f6d0ae', '#c98a5a'] as const;
const HAIR = ['#5a3324', '#2a1c2c', '#1f1620', '#2a1c2c', '#e8a83e', '#a84a2c'] as const;
const SHIRT = ['#ff5a4a', '#ffd04a', '#4fd0c0', '#ff8ac0', '#7fb4ff', '#ffffff', '#ff9a3a', '#a6e06a'] as const;

/** Somebody small, seen from the front. `wave` 0 has both arms down, 1 waves one, 2 has both in the air. */
function person({ build: { faces } }: Stage, x: number, y: number, z: number, tall: number, look: number, wave: 0 | 1 | 2 = 1) {
  const beat = look * 1.7 + x;
  const pick = (from: readonly string[]) => new Color(from[look % from.length]);
  const spot = (across: number, up: number, nearer: number): Spot => [x + across * tall, y + up * tall, z + nearer];
  const [skin, hair, shirt] = [pick(SKIN), pick(HAIR), new Color(SHIRT[(look * 3) % SHIRT.length])];
  faces.limb([spot(-0.13, 0, 0), spot(0.13, 0, 0), spot(0.13, 0.32, 0), spot(-0.13, 0.32, 0)], new Color(look % 2 ? '#26356e' : '#5a4a8a'), beat);
  faces.limb([spot(-0.19, 0.24, 0.1), spot(0.19, 0.24, 0.1), spot(0.14, 0.63, 0.1), spot(-0.14, 0.63, 0.1)], shirt, beat);
  for (const way of [-1, 1]) {
    const up = wave === 2 || (wave === 1 && way === (look % 2 ? 1 : -1));
    const [hand, high] = up ? [0.33, 0.93] : [0.26, 0.3];
    const sway = up ? tall * 0.09 : 0;
    faces.limb([spot(way * 0.1, 0.52, 0.2), spot(way * 0.14, 0.62, 0.2), spot(way * hand + 0.045, high, 0.2), spot(way * hand - 0.045, high, 0.2)], up ? skin : shirt, beat, [0, 0, sway, sway]);
  }
  const head = (up: number, wide: number, nearer: number) => round(x, y + up * tall, z + nearer, wide * tall, 9);
  faces.limb(head(0.84, 0.21, 0.3), hair, beat);
  faces.limb(head(0.79, 0.175, 0.4), skin, beat);
  for (const way of [-1, 1]) {
    const eye = way * 0.07;
    faces.limb([spot(eye - 0.022, 0.76, 0.5), spot(eye + 0.022, 0.76, 0.5), spot(eye + 0.022, 0.84, 0.5), spot(eye - 0.022, 0.84, 0.5)], new Color('#2a1c30'), beat);
  }
}

const upright = ({ build: { faces } }: Stage, x: number, y: number, z: number, tall: number, thick: number, ink: Color) =>
  faces.line(new Vector3(x, y, z), new Vector3(x, y + tall, z), thick, ink);

/** Bulbs on a wire that hangs in bows between posts. */
function bulbs(stage: Stage, from: readonly [number, number], to: readonly [number, number], high: number, bows: number, each: number) {
  const { faces, lamp } = stage.build;
  const count = bows * each;
  const hung = (i: number) => {
    const t = (i % each) / each;
    return new Vector3(from[0] + ((to[0] - from[0]) * i) / count, stage.y + (high - 0.34 * high * 4 * t * (1 - t)) * stage.size, from[1] + ((to[1] - from[1]) * i) / count);
  };
  for (let i = 0; i < count; i++) {
    const [a, b] = [hung(i), hung(i + 1)];
    faces.line(a, b, 0.34 * stage.size, new Color('#7484c8'));
    if (i % each) faces.lamp(a.x, a.y - 0.5, a.z + 0.4, 0.62 * stage.size, lamp, 5.5);
    else upright(stage, a.x, stage.y, a.z, high * stage.size, 0.45 * stage.size, new Color('#5566b0'));
  }
  upright(stage, to[0], stage.y, to[1], high * stage.size, 0.45 * stage.size, new Color('#5566b0'));
}

const flat = ({ build: { faces }, y }: Stage, a: readonly [number, number], b: readonly [number, number], up: number, ink: Color | string, kind: number = FACE.plain) =>
  faces.quad([[a[0], y + up, a[1]], [b[0], y + up, a[1]], [b[0], y + up, b[1]], [a[0], y + up, b[1]]], new Color(ink), kind);

/** Supper under umbrellas, with friends who wave at the match. */
function supper(stage: Stage) {
  const { build: { faces, lamp }, y, roof } = stage;
  const tables = [[0.2, 0.24, '#ff6a4a'], [0.74, 0.2, '#ffd04a'], [0.46, 0.6, '#fff0dc'], [0.88, 0.68, '#ff6a4a'], [0.1, 0.72, '#ffd04a']] as const;
  tables.forEach(([across, back, ink], i) => {
    const [x, z] = stage.at(across, back);
    faces.pool(x, y + 0.1 + i * 0.02, z, 8.6, roof.clone().lerp(lamp, 0.75), roof);
    faces.shape(new CylinderGeometry(2.1, 1.7, 2.1, 8, 1).translate(x, y + 1.05, z), '#fff2dc');
    upright(stage, x, y, z + 0.2, 7, 0.4, new Color('#f4e6d4'));
    faces.shape(new ConeGeometry(4.5, 2.4, 8, 1, true).translate(x, y + 7.4, z), ink);
    if (i < 3) for (const way of [-1, 1]) person(stage, x + way * 3.9, y, z + 0.6, 5, i * 2 + (way > 0 ? 1 : 0), way > 0 ? 1 : 0);
  });
  bulbs(stage, stage.at(0.02, 0.04), stage.at(0.98, 0.04), 9.2, 3, 5);
  bulbs(stage, stage.at(0.02, 0.92), stage.at(0.98, 0.92), 10, 3, 5);
}

/** A glass house full of plants, lit from inside, and somebody with a watering can. */
function greenhouse(stage: Stage) {
  const { build: { faces, lamp }, y, roof } = stage;
  const [x0, z] = stage.at(0.3, 0.5);
  const [x1] = stage.at(0.95, 0.5);
  const back = stage.at(0.3, 0.85)[1];
  const [low, high] = [6.4, 11];
  const middle = (z + back) / 2;
  faces.pool((x0 + x1) / 2, y + 0.1, z + 6, (x1 - x0) * 0.62, roof.clone().lerp(lamp, 0.7), roof);
  faces.quad([[x0, y, z], [x1, y, z], [x1, y + low, z], [x0, y + low, z]], new Color('#ffd070'), FACE.lamp);
  faces.quad([[x0, y + low, z], [x1, y + low, z], [x1, y + high, middle], [x0, y + high, middle]], new Color('#a8cf86'), FACE.lamp);
  for (let i = 0; i < 9; i++) {
    const x = x0 + ((i + 0.6) / 9.2) * (x1 - x0);
    const tall = 2.2 + 2.4 * Math.abs(Math.sin(i * 2.3));
    faces.fan([x, y + tall * 0.7, z + 0.2], round(x, y + tall * 0.7, z + 0.2, 1.7, 6, tall * 0.7), new Color(i % 2 ? '#2f9a58' : '#5cc05a'), new Color('#1f7a50'));
    if (i % 3 === 0) faces.fan([x + 0.6, y + tall, z + 0.4], round(x + 0.6, y + tall, z + 0.4, 0.8, 5), new Color('#ff7aa0'));
  }
  for (let i = 0; i <= 6; i++) {
    const x = x0 + (i / 6) * (x1 - x0);
    faces.line(new Vector3(x, y, z + 0.6), new Vector3(x, y + low, z + 0.6), 0.42, WHITE);
    faces.line(new Vector3(x, y + low, z + 0.6), new Vector3(x, y + high, middle + 0.6), 0.42, WHITE);
  }
  for (const [up, at] of [[low, z], [high, middle]] as const) faces.line(new Vector3(x0, y + up, at + 0.7), new Vector3(x1, y + up, at + 0.7), 0.6, WHITE);
  const [px, pz] = stage.at(0.16, 0.3);
  person(stage, px, y, pz, 5.4, 3, 1);
}

/** Somebody who looks at the stars, somebody who shows a friend where to look, and a dog. */
function stargazers(stage: Stage) {
  const { build: { faces, lamp }, y, roof } = stage;
  const [x, z] = stage.at(0.36, 0.32);
  faces.pool(x + 2, y + 0.1, z, 11, roof.clone().lerp(lamp, 0.62), roof);
  for (const way of [-1, 0, 1]) faces.line(new Vector3(x + way * 1.8, y, z), new Vector3(x, y + 4.2, z), 0.42, new Color('#f4e6d4'));
  faces.line(new Vector3(x + 1.8, y + 3.2, z + 0.4), new Vector3(x - 3.6, y + 7.4, z + 0.4), 1.7, new Color('#ff8a4a'));
  faces.line(new Vector3(x - 3, y + 6.9, z + 0.6), new Vector3(x - 4.2, y + 7.9, z + 0.6), 2.2, new Color('#ffe0a0'));
  person(stage, x + 4.1, y, z, 5.8, 4, 0);
  person(stage, x + 8.4, y, z - 2, 5, 1, 2);
  dog(stage, x - 6.4, y, z + 3, 1.35);
}

/** A small dog that sits and wags its tail. */
function dog({ build: { faces } }: Stage, x: number, y: number, z: number, size: number) {
  const [fur, dark] = [new Color('#f4d8a8'), new Color('#8a5638')];
  const spot = (across: number, up: number, nearer: number): Spot => [x + across * size, y + up * size, z + nearer];
  faces.limb([spot(-1.1, 0.5, 0), spot(-1, 0.1, 0), spot(-2.2, 1.5, 0), spot(-2.5, 1.2, 0)], dark, x, [0, 0, 0.5 * size, 0.5 * size]);
  faces.limb(round(x, y + 1.1 * size, z + 0.1, 1.15 * size, 8, 1.25 * size), fur, x);
  faces.limb(round(x + 0.5 * size, y + 2.6 * size, z + 0.2, size, 8, 0.9 * size), fur, x);
  for (const way of [-1, 1]) {
    faces.limb(round(x + (0.5 + way * 0.95) * size, y + 2.6 * size, z + 0.3, 0.34 * size, 6, 0.75 * size), dark, x);
    faces.limb(round(x + (0.55 + way * 0.36) * size, y + 2.75 * size, z + 0.4, 0.14 * size, 5), new Color('#2a1c30'), x);
  }
  faces.limb(round(x + 0.6 * size, y + 2.35 * size, z + 0.5, 0.24 * size, 5), new Color('#2a1c30'), x);
}

/** A court like ours, with children who play. */
function court(stage: Stage) {
  const { build: { faces }, y, roof } = stage;
  flat(stage, stage.at(0.04, 0.05), stage.at(0.96, 0.92), 0.2, '#1f9a8c');
  flat(stage, stage.at(0.08, 0.1), stage.at(0.92, 0.87), 0.35, '#e8844a');
  flat(stage, stage.at(0.49, 0.1), stage.at(0.51, 0.87), 0.5, '#fff4e0');
  for (const [a, b] of [[0.08, 0.24], [0.76, 0.92]] as const) flat(stage, stage.at(a, 0.3), stage.at(b, 0.67), 0.5, '#1f9a8c');
  for (const way of [-1, 1]) {
    const [x, z] = stage.at(0.5 + way * 0.43, 0.48);
    upright(stage, x, y, z, 7.4, 0.7, new Color('#dfe8ff'));
    const inner = x - way * 1.6;
    faces.quad([[inner - 2.2, y + 6.2, z + 0.3], [inner + 2.2, y + 6.2, z + 0.3], [inner + 2.2, y + 9.4, z + 0.3], [inner - 2.2, y + 9.4, z + 0.3]], WHITE);
    faces.line(new Vector3(inner - 1.2, y + 6.4, z + 1), new Vector3(inner + 1.2, y + 6.4, z + 1), 0.6, new Color('#ff6a2a'));
    const [lx, lz] = stage.at(0.5 + way * 0.46, 0.95);
    upright(stage, lx, y, lz, 8.2, 0.6, new Color('#dfe8ff'));
    faces.lamp(lx, y + 8.6, lz + 0.5, 1.5, new Color('#fff0c0'), 6);
    const [px, pz] = stage.at(0.5 + way * 0.42, 0.95);
    faces.pool(px, y + 0.6, pz + 5, 8, new Color('#ffd89a'), roof);
  }
  const players = [[0.3, 0.3, 2], [0.42, 0.6, 1], [0.6, 0.26, 2], [0.72, 0.62, 1], [0.8, 0.3, 0]] as const;
  players.forEach(([across, back, wave], i) => {
    const [x, z] = stage.at(across, back);
    person(stage, x, y + 0.6, z, 5.4, i * 5 + 2, wave);
  });
  const [bx, bz] = stage.at(0.52, 0.22);
  faces.limb(round(bx, y + 1.6, bz, 1.25, 9), new Color('#ffb03a'), 2, new Array<number>(9).fill(-7));
}

/** Washing on a line, which flaps in the wind, and children on the wall. */
function washing(stage: Stage) {
  const { build: { faces, lamp }, y, size, roof } = stage;
  const [x0, z] = stage.at(0.1, 0.3);
  const [x1] = stage.at(0.92, 0.3);
  const high = 8.2 * size;
  faces.pool((x0 + x1) / 2, y + 0.1, z + 3, 15, roof.clone().lerp(lamp, 0.55), roof);
  for (const x of [x0, x1]) upright(stage, x, y, z, high + 1, 0.8, new Color('#f4e6d4'));
  faces.line(new Vector3(x0, y + high, z), new Vector3(x1, y + high, z), 0.4, WHITE);
  const inks = ['#ff6a5a', '#ffffff', '#ffd04a', '#5fd0c8', '#ff9ac8', '#8fc0ff'];
  inks.forEach((ink, i) => {
    const x = x0 + 2 + (i * (x1 - x0 - 3)) / inks.length;
    const [wide, long] = [(x1 - x0) / 7.6, (i % 2 ? 4.6 : 3.4) * size];
    faces.limb([[x, y + high, z + 0.3], [x + wide, y + high, z + 0.3], [x + wide, y + high - long, z + 0.3], [x, y + high - long, z + 0.3]], new Color(ink), i * 0.9, [0, 0, 1.1, 1.1]);
  });
  for (const [across, look, wave] of [[0.24, 7, 2], [0.62, 10, 1], [0.78, 0, 2]] as const) {
    const [x, front] = stage.at(across, 0.06);
    person(stage, x, y, front, 5 * size, look, wave);
  }
}

/** Somebody up there has a swimming pool. */
function swimming(stage: Stage) {
  const { build: { faces, lamp }, y, size } = stage;
  flat(stage, stage.at(0.1, 0.1), stage.at(0.92, 0.84), 0.2, '#f4e2cc');
  flat(stage, stage.at(0.16, 0.18), stage.at(0.86, 0.74), 0.5, '#4fe6f0', FACE.lamp);
  for (const [across, back, ink] of [[0.34, 0.4, '#ff8a4a'], [0.66, 0.56, '#ff8ac0']] as const) {
    const [x, z] = stage.at(across, back);
    const lying = (wide: number, up: number): Spot[] => Array.from({ length: 9 }, (_, i) => [x + Math.cos((i / 4.5) * Math.PI) * wide, y + up, z - Math.sin((i / 4.5) * Math.PI) * wide]);
    faces.fan([x, y + 0.8, z], lying(4.2, 0.8), new Color(ink));
    faces.fan([x, y + 0.9, z], lying(2.1, 0.9), new Color('#2fb8d8'));
    person(stage, x, y - 1.4, z, 6 * size, across > 0.5 ? 9 : 6, 2);
  }
  for (const across of [0.1, 0.9]) {
    const [x, z] = stage.at(across, 0.9);
    upright(stage, x, y, z, 9 * size, 0.7, new Color('#5566b0'));
    faces.lamp(x, y + 9 * size, z + 0.4, 1.3 * size, lamp, 5);
  }
}

/** Grass, small round trees and lanterns between them. */
function garden(stage: Stage) {
  const { build: { faces, lamp }, y, size } = stage;
  const grass = new Color('#2f8a5e');
  flat(stage, stage.at(0.06, 0.08), stage.at(0.94, 0.88), 0.3, grass);
  const spots = [[0.16, 0.5], [0.3, 0.72], [0.5, 0.6], [0.72, 0.74], [0.88, 0.46]] as const;
  spots.forEach(([across, back], i) => {
    const [x, z] = stage.at(across, back);
    upright(stage, x, y, z, 5 * size, 0.9, new Color('#6b4a3a'));
    faces.shape(new ConeGeometry(3.4 * size, 7.4 * size, 7, 1, true).translate(x, y + 6.6 * size, z), i % 2 ? '#4fb46c' : '#38965e');
    const [lx, lz] = stage.at(across + 0.09, back - 0.34);
    faces.pool(lx, y + 0.4 + i * 0.02, lz, 6 * size, grass.clone().lerp(lamp, 0.8), grass);
    faces.lamp(lx, y + 2.2 * size, lz, 0.8 * size, lamp, 4.5);
  });
}

/** Light from below, through a glass roof. */
function skylight(across: number, wide: number) {
  return (stage: Stage) => {
    const { faces, lamp } = stage.build;
    const [a, b] = [stage.at(across - wide / 2, 0.2), stage.at(across + wide / 2, 0.62)];
    const { y, roof } = stage;
    faces.pool((a[0] + b[0]) / 2, y + 0.1, (a[1] + b[1]) / 2, (b[0] - a[0]) * 0.95, roof.clone().lerp(lamp, 0.55), roof);
    flat(stage, a, b, 1.4, lamp, FACE.lamp);
    for (let i = 0; i <= 4; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / 4;
      flat(stage, [x - 0.4, a[1]], [x + 0.4, b[1]], 1.7, '#33448c');
    }
    faces.shape(new BoxGeometry(b[0] - a[0] + 1, 1.4, 0.8).translate((a[0] + b[0]) / 2, y + 0.7, a[1] + 0.3), '#4a5aa4');
  };
}

const tower = (across: number, back: number, size: number) => (stage: Stage) => {
  const [x, z] = stage.at(across, back);
  stage.build.waterTower(x, stage.y, -z, size);
};

/** The roofs just behind our own, which are seen most of all. Each was put there on purpose; the rest of the city is by chance. */
const ROOFS: readonly Roof[] = [
  { from: -135, to: -92, row: 0, top: 39, wall: '#4a5aa8', kind: 0, roof: '#2c5a86', put: greenhouse },
  { from: -90, to: -47, row: 0, top: 42, wall: '#8a3848', kind: 0, roof: '#8e4650', put: supper },
  { from: -45, to: -15, row: 0, top: 40, wall: '#4a5aa8', kind: 2, roof: '#1f6474', put: stargazers },
  // The puppy of `parade-puppy.ts` lives here, with those who hold its ropes.
  {
    from: 15, to: 44, row: 0, top: 40, wall: '#8a3848', kind: 0, roof: '#235f7c',
    put(stage) {
      const { y, roof, build: { faces, lamp } } = stage;
      const [x, z] = stage.at(0.5, 0.42);
      faces.pool(x, y + 0.1, z, 14, roof.clone().lerp(lamp, 0.7), roof);
      for (const [across, look] of [[0.09, 8], [0.92, 5]] as const) person(stage, stage.at(across, 0.2)[0], y, stage.at(across, 0.2)[1], 5.2, look, 2);
    },
  },
  { from: 46, to: 97, row: 0, top: 39, wall: '#4a5aa8', kind: 4, roof: '#33468e', put: court },
  {
    from: 99, to: 135, row: 0, top: 40, wall: '#8a3848', kind: 0, roof: '#7e4460',
    put(stage) {
      tower(0.64, 0.4, 1.35)(stage);
      person(stage, stage.at(0.16, 0.2)[0], stage.y, stage.at(0.16, 0.2)[1], 5.4, 7, 1);
    },
  },
  { from: -135, to: -97, row: 1, top: 45, wall: '#8a4a5a', kind: 0, roof: '#33468e', put: swimming },
  { from: -95, to: -57, row: 1, top: 47, wall: '#4a5aa8', kind: 1, roof: '#2c5a86', put: garden },
  { from: -55, to: -15, row: 1, top: 44, wall: '#8a3848', kind: 0, roof: '#7e4460', put: washing },
  { from: 15, to: 58, row: 1, top: 44, wall: '#4a5aa8', kind: 2, roof: '#33468e', put(stage) { skylight(0.26, 0.36)(stage); tower(0.8, 0.45, 1.5)(stage); } },
  { from: 60, to: 97, row: 1, top: 40, wall: '#8a3848', kind: 0, roof: '#8e4650', put: garden },
  { from: 99, to: 135, row: 1, top: 38, wall: '#4a5aa8', kind: 1, roof: '#1f6474', put: skylight(0.5, 0.6) },
];

/** How far to each side the chosen roofs reach. */
export const CHOSEN = 135;

export function nearRoofs(build: Builder, rows: readonly { away: number; deep: number }[]): void {
  for (const { from, to, row, top, wall, kind, roof, put } of ROOFS) {
    const place = rows[row];
    if (!place) continue;
    const { away, deep } = place;
    const ink = new Color(roof);
    const y = build.house({ x0: from, x1: to, away, deep, top, wall, kind, roof: ink });
    // Things further off are made a little larger, or nobody would see what they are.
    put({ build, roof: ink, y, size: row ? 1.25 : 1, at: (across, back) => [from + (to - from) * across, -away - 3 - (deep - 6) * back] });
  }
}

/** Where the puppy sits: in the middle of its roof. */
export const PUPPY_AT = { x: 29.5, y: 42.4, away: 112 } as const;

