import { BoxGeometry, Color, ConeGeometry, CylinderGeometry, ExtrudeGeometry, Path, Shape, Vector3 } from 'three';
import { mix, repeatable } from './build.ts';
import { EYE, FACE, Faces } from './diorama.ts';
import { CHOSEN, nearRoofs } from './rooftops.ts';

/** Metres from one avenue to the next, and from one cross street to the next. */
export const AVENUE = { every: 150, wide: 30 } as const;
const STREET = { every: 66, wide: 15 } as const;
const FIRST = 92;

/** Kinds of windows, by their place in the picture that `skyscrapers.ts` draws: how big one is with its bit of wall. */
export const KINDS = [
  { name: 'brick', wide: 4.6, tall: 5 },
  { name: 'glass', wide: 5.6, tall: 4.8 },
  { name: 'stone', wide: 4.4, tall: 5.6 },
  { name: 'ribbons', wide: 9, tall: 5 },
  { name: 'loft', wide: 7.5, tall: 7 },
] as const;

export interface CityInks { brick: string; stone: string; glass: string; slate: string; roof: string; lamp: string; gold: string }

/** Where the river is, seen from above: `far` metres away it lies to the left of `x`. */
export const RIVER = { near: 640, far: 1750, bank: -205, slant: 0.3 } as const;
const bankAt = (away: number) => RIVER.bank - (away - RIVER.near) * RIVER.slant;

/** How high most things reach in the picture `away` metres off, in metres beside the fence: like the seats of a theatre. */
const usualTop = (away: number) => 0.55 + Math.min(1, Math.max(0, (away - FIRST) / 900)) ** 0.5 * 3.05;

/** What has to stay in sight: nothing nearer than `away` may reach higher than `under` between these two places. */
const VIEWS = [
  // The big screen, and the towers behind it.
  { from: 5.5, to: 9.3, away: 330, under: 1.2 },
  { from: 5.5, to: 9.3, away: 560, under: 2.3 },
  { from: -9.9, to: -4.7, away: 1300, under: 1.5 },
  // Low houses across the river, with the last of the sunset over them.
  { from: -10.4, to: -4.3, away: 9999, under: 2.75 },
  { from: 9.3, to: 10.6, away: 760, under: 2.3 },
] as const;

/** The famous ones, by where they show: metres from the middle beside the fence, and how high their top reaches there. */
interface Famous { at: number; away: number; wide: number; top: number; draw: 'spire' | 'slant' | 'crown' | 'steps' | 'twin' }
const FAMOUS: readonly Famous[] = [
  { at: 7.35, away: 560, wide: 74, top: 4.02, draw: 'spire' },
  { at: 9.5, away: 760, wide: 70, top: 3.75, draw: 'slant' },
  { at: 5.75, away: 900, wide: 74, top: 3.5, draw: 'steps' },
  { at: -3.6, away: 620, wide: 52, top: 3.1, draw: 'crown' },
  { at: -11.9, away: 900, wide: 90, top: 3.7, draw: 'steps' },
  { at: 3.4, away: 1000, wide: 76, top: 3.2, draw: 'twin' },
  { at: 12.6, away: 640, wide: 66, top: 4.2, draw: 'crown' },
];

export function buildCity(lens: { horizon: number; zoom: number }, inks: CityInks, low: boolean, reachesTo: number): Faces {
  const random = repeatable(29);
  const faces = new Faces();
  const roofInk = new Color(inks.roof);
  const lamp = new Color(inks.lamp);
  const gold = new Color(inks.gold);
  const walls: readonly (readonly [ink: string, kind: number])[] = [
    [inks.brick, 0], [inks.stone, 2], [inks.glass, 1], [inks.slate, 3], [inks.brick, 4], [inks.stone, 0], [inks.glass, 3], [inks.slate, 2],
  ];

  /** A block of building, with the sides that can be seen from the middle. */
  function block(x0: number, x1: number, away: number, deep: number, y0: number, y1: number, ink: Color, kind: number) {
    const cell = KINDS[kind];
    const [wide, tall] = cell ? [cell.wide, cell.tall] : [1, 1];
    const [u, v] = [Math.floor(random(0, 32)), Math.floor(random(0, 32))];
    const [near, far] = [-away, -away - deep];
    // Far away they are drawn a little larger, or they would be too small to see.
    const larger = 1 + away / 700;
    const up = Math.max(1, Math.round((y1 - y0) / tall / larger));
    const across = (metres: number) => Math.max(1, Math.round(metres / wide / larger));
    faces.quad([[x0, y0, near], [x1, y0, near], [x1, y1, near], [x0, y1, near]], ink, kind, [u, v, across(x1 - x0), up]);
    // The light is in the west, on the left, so sides that look that way are brighter.
    if (x0 > 0) faces.quad([[x0, y0, far], [x0, y0, near], [x0, y1, near], [x0, y1, far]], ink.clone().multiplyScalar(1.28), kind, [u + 7, v, across(deep), up]);
    if (x1 < 0) faces.quad([[x1, y0, near], [x1, y0, far], [x1, y1, far], [x1, y1, near]], ink.clone().multiplyScalar(0.62), kind, [u + 7, v, across(deep), up]);
    if (y1 < EYE + 1) faces.quad([[x0, y1, near], [x1, y1, near], [x1, y1, far], [x0, y1, far]], kind === FACE.plain ? ink.clone().multiplyScalar(1.25) : roofInk.clone().lerp(ink, 0.25));
  }
  /** A little ledge round the top, which catches the last light. */
  function ledge(x0: number, x1: number, away: number, deep: number, y: number, ink: Color, thick = 2.2, roof = roofInk.clone().lerp(ink, random(0.05, 0.4)).multiplyScalar(random(0.8, 1.15))) {
    block(x0 - 1, x1 + 1, away - 1, deep + 2, y, y + thick, ink.clone().lerp(new Color('#ffdcb8'), 0.4), FACE.plain);
    if (y + thick > EYE) return;
    const [near, far, top] = [-away - 1.6, -away - deep + 1.6, y + thick + 0.1];
    faces.quad([[x0 + 1.4, top, near], [x1 - 1.4, top, near], [x1 - 1.4, top, far], [x0 + 1.4, top, far]], roof, FACE.roof);
  }

  function waterTower(x: number, y: number, away: number, size: number) {
    const wood = mix(inks.brick, '#d8925c', 0.45);
    const legs = 5 * size;
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      faces.shape(new BoxGeometry(0.6 * size, legs, 0.6 * size).translate(x + dx * 2.1 * size, y + legs / 2, -away + dz * 2.1 * size), '#2a2f4c');
    }
    faces.shape(new CylinderGeometry(3.3 * size, 3.5 * size, 6.4 * size, 9, 1, true).translate(x, y + legs + 3.2 * size, -away), wood);
    for (const at of [1.2, 3.2, 5.2]) faces.shape(new CylinderGeometry(3.55 * size, 3.6 * size, 0.45 * size, 9, 1, true).translate(x, y + legs + at * size, -away), '#3a2b3c');
    faces.shape(new ConeGeometry(4.1 * size, 3 * size, 9, 1, true).translate(x, y + legs + 7.8 * size, -away), mix(inks.roof, '#c8d4f0', 0.3));
  }

  function roofThings(x0: number, x1: number, away: number, deep: number, y: number, clear: boolean) {
    const what = random(clear ? 0.34 : 0, 1);
    const wide = x1 - x0;
    let boxes = 2;
    if (what < 0.36) waterTower(x0 + wide * random(0.28, 0.72), y, away + deep * random(0.25, 0.5), random(1.05, 1.5));
    else if (what < 0.56) {
      // People have supper there, under umbrellas and strings of lamps.
      boxes = 1;
      const [back, front] = [-away - deep * 0.7, -away - 8];
      for (let i = 0; i < 4; i++) {
        const [x, z] = [x0 + wide * (0.26 + 0.44 * (i % 2)) + random(-2, 2), i < 2 ? back : front];
        faces.shape(new ConeGeometry(4.6, 2.4, 6, 1, true).translate(x, y + 5.2, z), ['#ff6a4a', '#ffd04a', '#fff0dc'][i % 3] ?? '#ff6a4a');
        lampAt(x + 1.4, y + 2.2, z + 2, 1.3, lamp, FACE.lamp, 5);
      }
    } else if (what < 0.66) {
      // A garden with a few small trees.
      faces.quad([[x0 + 3, y + 0.4, -away - 4], [x1 - 3, y + 0.4, -away - 4], [x1 - 3, y + 0.4, -away - deep * 0.8], [x0 + 3, y + 0.4, -away - deep * 0.8]], new Color('#3f8a5c'));
      for (let i = 0; i < 5; i++) {
        faces.shape(new ConeGeometry(2.4, 6, 6, 1, true).translate(random(x0 + 5, x1 - 5), y + 3.4, -away - random(5, deep * 0.6)), i % 2 ? '#4fa064' : '#2f7a58');
      }
    } else if (what < 0.75) {
      boxes = 0;
      // Another roof to play on.
      const [a, b, near, far] = [x0 + wide * 0.14, x1 - wide * 0.14, -away - 6, -away - deep * 0.82];
      const flat = (c0: number, c1: number, d0: number, d1: number, up: number, ink: string) =>
        faces.quad([[c0, y + up, d0], [c1, y + up, d0], [c1, y + up, d1], [c0, y + up, d1]], new Color(ink));
      flat(a, b, near, far, 0.3, '#2f9a86');
      flat(a + 3, b - 3, near - 3, far + 3, 0.5, '#e07a42');
      flat((a + b) / 2 - 0.6, (a + b) / 2 + 0.6, near - 3, far + 3, 0.7, '#fff4e0');
      for (const x of [a + 5, b - 5]) {
        line(new Vector3(x, y, (near + far) / 2), new Vector3(x, y + 9, (near + far) / 2), 0.9, new Color('#dfe8ff'));
        lampAt(x, y + 9, (near + far) / 2 + 1, 1.7, new Color('#fff0c0'), FACE.lamp, 5);
      }
    } else if (what < 0.83) {
      boxes = 0;
      // Somebody up there has a swimming pool.
      faces.quad([[x0 + 5, y + 0.5, -away - 6], [x1 - 5, y + 0.5, -away - 6], [x1 - 5, y + 0.5, -away - deep * 0.6], [x0 + 5, y + 0.5, -away - deep * 0.6]], new Color('#4fe6f0'), FACE.lamp);
      for (let i = 0; i < 4; i++) faces.quad([[x0 + 7 + i * 6, y + 0.4, -away - 1.5], [x0 + 10 + i * 6, y + 0.4, -away - 1.5], [x0 + 10 + i * 6, y + 0.4, -away - 5], [x0 + 7 + i * 6, y + 0.4, -away - 5]], new Color(i % 2 ? '#ffffff' : '#ff8a5a'));
    }
    // Light from below through a glass roof, or out of the door at the top of the stairs.
    if (what > 0.83) {
      const [w, x] = [wide * random(0.2, 0.45), x0 + wide * random(0.1, 0.45)];
      faces.quad([[x, y + 0.6, -away - 5], [x + w, y + 0.6, -away - 5], [x + w, y + 0.6, -away - 17], [x, y + 0.6, -away - 17]], lamp, FACE.lamp);
      for (const share of [0, 0.25, 0.5, 0.75, 1]) block(x + w * share - 0.4, x + w * share + 0.4, away + 5, 12, y, y + 1.3, roofInk, FACE.plain);
    }
    for (let i = 0; i < boxes; i++) {
      const [w, h] = [random(3, 9), random(2, 5)];
      const x = random(x0 + 1, x1 - w - 1);
      const back = away + random(2, deep * 0.6);
      block(x, x + w, back, w, y, y + h, mix(inks.slate, '#c9d6f2', random(0.1, 0.4)), FACE.plain);
    }
  }

  const line = faces.line.bind(faces);
  /** Too small and far away to need more than two triangles. */
  function lampAt(x: number, y: number, z: number, size: number, ink: Color, kind: number = FACE.lamp, shine = 0) {
    faces.quad([[x, y - size * 1.25, z], [x + size * 1.25, y, z], [x, y + size * 1.25, z], [x - size * 1.25, y, z]], ink, kind);
    if (shine) faces.glows.push({ at: [x, y, z + 1], size: size * shine, ink });
  }

  const red = new Color('#ff4a3a');

  function mast(x: number, y: number, away: number, tall: number, thick = 1.6) {
    line(new Vector3(x, y, -away), new Vector3(x, y + tall, -away), thick, mix(inks.slate, '#dfe8ff', 0.35));
    lampAt(x, y + tall, -away + 1, thick * 1.25, red);
  }

  function famous({ at, away, wide, top, draw }: Famous) {
    const x = (at * away) / lens.zoom;
    const y = EYE + ((top - lens.horizon) * away) / lens.zoom;
    const half = wide / 2;
    const [stone, glass] = [mix(inks.stone, '#ffffff', 0.12), mix(inks.glass, '#8fd8ff', 0.18)];
    const step = (share: number, from: number, to: number, ink: Color, kind: number) => {
      block(x - half * share, x + half * share, away + wide * (1 - share) * 0.5, wide * share, y * from, y * to, ink, kind);
      ledge(x - half * share, x + half * share, away + wide * (1 - share) * 0.5, wide * share, y * to, ink);
    };
    if (draw === 'spire') {
      for (const [share, from, to] of [[1, 0, 0.42], [0.8, 0.42, 0.56], [0.62, 0.56, 0.72]] as const) step(share, from, to, stone, 2);
      // A crown of shining arches, each smaller than the one below, and a needle.
      const foot = y * 0.72;
      const tall = y * 0.17;
      for (let i = 0; i < 5; i++) {
        const w = half * 0.56 * (1 - i * 0.2);
        const y0 = foot + (tall * i) / 5;
        const arch = new Shape().moveTo(-w, 0).lineTo(w, 0).lineTo(w, tall * 0.12).quadraticCurveTo(w * 0.9, tall * 0.44, 0, tall * 0.5).quadraticCurveTo(-w * 0.9, tall * 0.44, -w, tall * 0.12);
        faces.shape(new ExtrudeGeometry(arch, { depth: w * 1.6, bevelEnabled: false, curveSegments: 6 }).translate(x, y0, -away - half - w * 0.8 + i * 2), gold.clone().lerp(new Color('#ffffff'), i * 0.12), i % 2 ? FACE.plain : FACE.crown);
      }
      faces.shape(new ConeGeometry(half * 0.1, y * 0.2, 6, 1, true).translate(x, y * 0.98, -away - half), '#f4e6c8', FACE.crown);
      lampAt(x, y * 1.08, -away, 2, new Color('#ffffff'));
    } else if (draw === 'slant') {
      block(x - half, x + half, away, wide, 0, y * 0.86, glass, 1);
      const [y0, y1] = [y * 0.86, y];
      const [near, far] = [-away, -away - wide];
      faces.quad([[x - half, y0, near], [x + half, y0, near], [x + half, y1, near], [x - half, y0 + 1, near]], glass, 1, [3, 3, 12, 6]);
      if (x > 0) faces.quad([[x - half, y0, far], [x - half, y0, near], [x - half, y0 + 1, near], [x - half, y0 + 1, far]], glass);
      line(new Vector3(x - half, y0 + 1, near + 1), new Vector3(x + half, y1, near + 1), 3, gold, FACE.crown);
    } else if (draw === 'steps') {
      for (const [share, from, to] of [[1, 0, 0.55], [0.78, 0.55, 0.74], [0.56, 0.74, 0.88]] as const) step(share, from, to, mix(inks.brick, inks.stone, 0.4), 0);
      block(x - half * 0.4, x + half * 0.4, away + wide * 0.3, wide * 0.4, y * 0.88, y * 0.95, gold, FACE.crown);
      mast(x, y * 0.95, away + wide * 0.3, y * 0.14);
    } else if (draw === 'twin') {
      for (const side of [-1, 1]) {
        block(x + side * half - half * 0.42, x + side * half + half * 0.42, away, wide * 0.7, 0, y, glass, 3);
        block(x + side * half - half * 0.42, x + side * half + half * 0.42, away - 1, wide * 0.7, y, y + 5, gold, FACE.crown);
      }
      block(x - half, x + half, away + 10, wide * 0.3, y * 0.7, y * 0.76, glass, 3);
    } else {
      step(1, 0, 0.8, mix(inks.slate, inks.glass, 0.5), 2);
      // A green copper roof with light under its edge.
      block(x - half * 0.8, x + half * 0.8, away + 6, wide * 0.8, y * 0.8, y * 0.84, gold, FACE.crown);
      faces.shape(new ConeGeometry(half * 1.15, y * 0.13, 4, 1, true).rotateY(Math.PI / 4).translate(x, y * 0.905, -away - half), mix('#4fc0a0', inks.slate, 0.25));
      mast(x, y * 0.96, away + half, y * 0.07);
    }
  }

  /** Whether something special stands there, or in front of it and lower than it would be. */
  const kept = (x0: number, x1: number, away: number) =>
    FAMOUS.some((each) => {
      const x = (each.at * each.away) / lens.zoom;
      return Math.abs(away - each.away) < each.wide * 0.9 && x1 > x - each.wide / 2 && x0 < x + each.wide / 2;
    });

  // The nearest first, so that what they hide is never worked out.
  const special = FAMOUS.map((each) => ({ ...each, done: false }));
  let gap: number = STREET.every;
  const deepest = STREET.every - STREET.wide;
  nearRoofs({
    faces, lamp, waterTower,
    house({ x0, x1, away, deep, top, wall, kind, roof }) {
      const ink = new Color(wall);
      block(x0, x1, away, deep, 0, top, ink, kind);
      ledge(x0, x1, away, deep, top, ink, 2.2, roof);
      return top + 2.4;
    },
  }, [FIRST, FIRST + STREET.every].map((away) => ({ away, deep: deepest })));
  for (let away = FIRST; away < (low ? 1900 : 2400); away += gap) {
    if (away > 1100) gap *= 1.16;
    for (const each of special) {
      if (each.done || each.away > away) continue;
      each.done = true;
      famous(each);
    }
    const reach = (reachesTo * away) / lens.zoom + 40;
    const most = Math.ceil(reach / AVENUE.every);
    for (let k = -most; k < most; k++) {
      const left = k * AVENUE.every + AVENUE.wide / 2;
      const long = AVENUE.every - AVENUE.wide;
      if (away < FIRST + STREET.every * 1.5 && Math.abs(left + long / 2) < CHOSEN) continue;
      const lots = away > 1500 ? 1 : random(0, 1) < (away > 500 ? 0.85 : 0.6) ? 2 : 3;
      let x = left;
      for (let i = 0; i < lots; i++) {
        const wide = i === lots - 1 ? left + long - x : (long / lots) * random(0.75, 1.25);
        const [x0, x1] = [x, x + wide - 1.5];
        x += wide;
        if (x0 > reach || x1 < -reach || kept(x0, x1, away)) continue;
        if (away > RIVER.near - 60 && away < RIVER.far && x0 < bankAt(away)) continue;
        const lift = random(0, 1);
        const beside = (x: number) => (x * lens.zoom) / away;
        const view = VIEWS.find((each) => away < each.away && beside(x1) > each.from && beside(x0) < each.to);
        // A few stand out above the rest.
        const top0 = Math.min(usualTop(away) * (0.58 + 0.42 * lift) + (lift > 0.9 && away > 240 ? 0.45 : 0), view ? view.under * (0.7 + 0.3 * lift) : 9);
        const y = Math.max(12, EYE + ((top0 - lens.horizon) * away) / lens.zoom);
        const [inkName, near] = walls[Math.floor(random(0, walls.length))] ?? [inks.brick, 0];
        // From far away small windows turn into little crosses, so only those with wide panes stand there.
        const kind = away < 450 ? near : near === 4 ? 3 : near === 0 ? 1 : near;
        const ink = mix(inkName, '#ffffff', random(0, 0.12)).multiplyScalar(random(0.82, 1.1));
        const deep = Math.min(gap, STREET.every) - STREET.wide;
        const steps = lift > 0.6 && y > EYE && !view ? 1 + Math.round(random(0, 1)) : 0;
        block(x0, x1, away, deep, 0, y, ink, kind);
        if (away < 750) ledge(x0, x1, away, deep, y, ink);
        let [a, b, top] = [x0, x1, y];
        for (let n = 0; n < steps; n++) {
          const cut = (b - a) * 0.17;
          [a, b] = [a + cut, b - cut];
          const next = top + (y - 20) * 0.16 + 4;
          block(a, b, away + cut, deep - cut * 2, top, next, ink, kind);
          top = next;
        }
        if (y < EYE && away < (low ? 280 : 340)) roofThings(x0, x1, away, deep, y + 2.2, view !== undefined && view.away < 400);
        else if (y < EYE) continue;
        else if (lift > 0.88) mast((a + b) / 2, top, away + 8, random(14, 34), Math.max(1.4, away / 700));
        else if (lift > 0.62 && away < 1100) block(a, b, away - 0.5, 4, top - 4, top - 0.8, lift > 0.75 ? gold : lamp, FACE.crown);
      }
    }
  }

  bridge();
  /** An old stone bridge that hangs from its cables, with a lamp on every rope. */
  function bridge() {
    const [ax, az] = [-(8.55 * 760) / lens.zoom, -760];
    const [bx, bz] = [-(4.85 * 1080) / lens.zoom, -1080];
    const along = new Vector3(bx - ax, 0, bz - az);
    const span = along.length();
    along.normalize();
    const across = new Vector3(-along.z, 0, along.x);
    const spot = (t: number, y: number, side: number) => new Vector3(ax, y, az).addScaledVector(along, t).addScaledVector(across, side);
    const stone = mix(inks.stone, '#e8b078', 0.72);
    const steel = mix(inks.slate, '#dce8ff', 0.45);
    const [top, deck, half] = [162, 46, 21];
    const turn = Math.atan2(-along.z, along.x) + Math.PI / 2;

    const tower = new Shape().moveTo(-half - 6, 0).lineTo(half + 6, 0).lineTo(half + 4, top).lineTo(-half - 4, top);
    for (const side of [-1, 1]) {
      const [x0, x1] = side < 0 ? [-half + 1, -4] : [4, half - 1];
      const middle = (x0 + x1) / 2;
      tower.holes.push(new Path().moveTo(x0, deck + 6).lineTo(x0, top - 48).quadraticCurveTo(x0, top - 34, middle, top - 22)
        .quadraticCurveTo(x1, top - 34, x1, top - 48).lineTo(x1, deck + 6));
    }
    for (const [x, z] of [[ax, az], [bx, bz]] as const) {
      const place = (geometry: ExtrudeGeometry | BoxGeometry) => geometry.rotateY(turn).translate(x, 0, z);
      faces.shape(place(new ExtrudeGeometry(tower, { depth: 20, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -10)), stone);
      faces.shape(place(new BoxGeometry(half * 2 + 16, 7, 26).translate(0, top + 1, 0)), mix(inks.stone, '#ffe4bc', 0.6));
      faces.shape(place(new BoxGeometry(half * 2 + 18, 12, 30).translate(0, 6, 0)), stone.clone().multiplyScalar(0.7));
      // Lamps at its foot shine up the stone.
      faces.shape(place(new BoxGeometry(half * 2 + 13, 2.4, 22).translate(0, deck + 8, 0)), lamp, FACE.crown);
    }
    const ends = [-span * 0.62, span * 1.5] as const;
    for (const side of [-half, half]) {
      const height = (t: number) => {
        if (t < 0) return deck + (top - deck) * (1 + t / (span * 0.62)) ** 1.6;
        if (t > span) return deck + (top - deck) * Math.max(0, 1 - (t - span) / (span * 0.5)) ** 1.6;
        return deck + 9 + (top - deck - 9) * (2 * (t / span) - 1) ** 2;
      };
      const pieces = low ? 26 : 44;
      for (let i = 0; i < pieces; i++) {
        const [t0, t1] = [i, i + 1].map((n) => ends[0] + ((ends[1] - ends[0]) * n) / pieces) as [number, number];
        const [a, b] = [spot(t0, height(t0), side), spot(t1, height(t1), side)];
        line(a, b, 3.2, steel);
        line(spot(t0, deck, side), a, 0.9, steel);
        lampAt(a.x, a.y + 1, a.z + 2, 2.5, lamp, FACE.crown, side > 0 ? 5.5 : 0);
        // The road, with its own row of lamps.
        faces.quad([spot(t0, deck - 5, side).toArray(), spot(t1, deck - 5, side).toArray(), spot(t1, deck, side).toArray(), spot(t0, deck, side).toArray()], stone.clone().multiplyScalar(0.8));
        const low1 = spot((t0 + t1) / 2, deck + 1, side);
        lampAt(low1.x, low1.y, low1.z + 2, 1.7, gold);
      }
    }
  }

  // Water, and streets under everything else.
  const [near, far] = [RIVER.near - 60, RIVER.far];
  faces.quad([[-9000, 0.5, -near], [bankAt(near), 0.5, -near], [bankAt(far), 0.5, -far], [-9000, 0.5, -far]], new Color('#ffffff'), FACE.water);
  faces.quad([[-9000, 0, -FIRST * 0.8], [9000, 0, -FIRST * 0.8], [9000, 0, -3600], [-9000, 0, -3600]], new Color('#ffffff'), FACE.street);
  return faces;
}
