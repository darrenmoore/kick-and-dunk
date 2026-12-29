import {
  BoxGeometry, type BufferGeometry, BufferGeometry as Geometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, RepeatWrapping, SphereGeometry,
} from 'three';
import { definePiece } from '../arena/piece.ts';
import { fromFence } from './shared/backdrop.ts';
import { wood } from './shared/boats.ts';
import { css, drawn, joined, mix, placeMatrix, repeatable, toon } from './shared/build.ts';

type Pen = CanvasRenderingContext2D;

/** One floor with two windows side by side, in metres. The picture has four floors of three windows, and joins up with itself. */
const FLOOR = 1.86;
const BAY = 1.5;
const [BAYS, FLOORS] = [3, 4];
const DOTS = 170;
const DEEP = 2.5;
/** How far down it goes. Its foot is never seen. */
const BELOW = 7;

function lamplight(pen: Pen, x: number, y: number, w: number, h: number, bright: number) {
  const light = pen.createRadialGradient(x + w * 0.5, y + h * 0.35, 0, x + w * 0.5, y + h * 0.4, h * 0.85);
  light.addColorStop(0, bright > 0.5 ? '#fff6c4' : '#ffd98a');
  light.addColorStop(0.55, '#ffc255');
  light.addColorStop(1, '#ec8a35');
  pen.fillStyle = light;
  pen.fillRect(x, y, w, h);
}

/** What can be seen in a window: people at home in the evening, in a box 100 wide and 130 high with y down. */
const homes: readonly ((pen: Pen) => void)[] = [
  // Somebody who waves.
  (pen) => {
    pen.fillStyle = pen.strokeStyle = '#7a3f4e';
    pen.lineWidth = 9;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.arc(48, 74, 15, 0, 7);
    pen.fill();
    pen.beginPath();
    pen.ellipse(48, 122, 25, 34, 0, 0, 7);
    pen.fill();
    pen.beginPath();
    pen.moveTo(66, 106);
    pen.lineTo(82, 84);
    pen.lineTo(78, 62);
    pen.stroke();
  },
  // A cat on the window sill.
  (pen) => {
    pen.fillStyle = '#4a2c48';
    pen.beginPath();
    pen.ellipse(60, 112, 17, 22, 0, 0, 7);
    pen.fill();
    pen.beginPath();
    pen.arc(54, 86, 13, 0, 7);
    pen.fill();
    for (const x of [46, 62]) {
      pen.beginPath();
      pen.moveTo(x - 6, 80);
      pen.lineTo(x, 64);
      pen.lineTo(x + 6, 80);
      pen.fill();
    }
    pen.strokeStyle = '#4a2c48';
    pen.lineWidth = 7;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(74, 124);
    pen.quadraticCurveTo(94, 116, 86, 96);
    pen.stroke();
  },
  // A big plant.
  (pen) => {
    pen.fillStyle = '#c05a38';
    pen.fillRect(34, 106, 30, 24);
    for (const [turn, ink] of [[-1, '#2f7a50'], [-0.5, '#46a064'], [0, '#2f7a50'], [0.5, '#46a064'], [1, '#2f7a50']] as const) {
      pen.save();
      pen.translate(49, 108);
      pen.rotate(turn);
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(0, -28, 8, 28, 0, 0, 7);
      pen.fill();
      pen.restore();
    }
  },
  // A lamp that hangs down.
  (pen) => {
    pen.fillStyle = '#8a4a3a';
    pen.fillRect(48, 0, 4, 34);
    pen.beginPath();
    pen.moveTo(28, 52);
    pen.lineTo(40, 32);
    pen.lineTo(60, 32);
    pen.lineTo(72, 52);
    pen.fill();
    pen.fillStyle = '#fffbe0';
    pen.beginPath();
    pen.arc(50, 54, 8, 0, Math.PI);
    pen.fill();
  },
  () => {},
];

function facade(brick: string, trim: string) {
  const [wide, tall] = [Math.round(BAYS * BAY * DOTS), Math.round(FLOORS * FLOOR * DOTS)];
  return drawn(wide, tall, (pen) => {
    const random = repeatable(71);
    pen.fillStyle = css(mix(brick, '#3a1838', 0.22));
    pen.fillRect(0, 0, wide, tall);
    const [bw, bh] = [wide / 20, tall / 92];
    for (let row = 0; row < 92; row++) {
      for (let i = 0; i < 20; i++) {
        pen.fillStyle = css(mix(brick, random(0, 1) > 0.5 ? '#ffc49a' : '#4a1c3c', random(0, 0.16)));
        const x = (i + (row % 2) * 0.5) * bw;
        pen.fillRect(x + 1, row * bh + 1, bw - 2, bh - 2);
        if (x + bw > wide) pen.fillRect(x - wide + 1, row * bh + 1, bw - 2, bh - 2);
      }
    }
    for (let floor = 0; floor < FLOORS; floor++) {
      const y0 = floor * FLOOR * DOTS;
      pen.fillStyle = css(mix(trim, brick, 0.35));
      pen.fillRect(0, y0 + FLOOR * DOTS - 12, wide, 9);
      for (let bay = 0; bay < BAYS; bay++) {
        const [w, h] = [0.86 * DOTS, 1.16 * DOTS];
        const x = (bay + 0.5) * BAY * DOTS - w / 2;
        const y = y0 + 0.36 * DOTS;
        // A stone arch over it, a sill under it.
        pen.fillStyle = css(mix(trim, '#6a4a6a', 0.2));
        pen.beginPath();
        pen.moveTo(x - 15, y + 26);
        pen.quadraticCurveTo(x + w / 2, y - 48, x + w + 15, y + 26);
        pen.fill();
        pen.fillStyle = trim;
        pen.fillRect(x - 11, y, w + 22, h + 4);
        pen.fillRect(x - 19, y + h + 2, w + 38, 15);
        pen.fillStyle = 'rgb(40 16 50 / 0.35)';
        pen.fillRect(x - 19, y + h + 17, w + 38, 6);
        const home = random(0, 1);
        const lit = home < 0.8;
        if (lit) lamplight(pen, x, y, w, h, random(0, 1));
        else {
          const sky = pen.createLinearGradient(x, y, x + w, y + h);
          sky.addColorStop(0, '#6f9ae0');
          sky.addColorStop(1, '#27407e');
          pen.fillStyle = sky;
          pen.fillRect(x, y, w, h);
        }
        if (lit) {
          pen.save();
          pen.beginPath();
          pen.rect(x, y, w, h);
          pen.clip();
          pen.translate(x, y);
          pen.scale(w / 100, h / 130);
          homes[(floor * BAYS + bay) % homes.length]?.(pen);
          if ((floor + bay) % 2) {
            // Curtains.
            pen.fillStyle = ['#e8607a', '#3fa8a0', '#f6e6c8'][(floor + bay) % 3] ?? '#e8607a';
            for (const way of [0, 1]) {
              pen.beginPath();
              pen.moveTo(way * 100, 0);
              pen.lineTo(way ? 66 : 34, 0);
              pen.quadraticCurveTo(way ? 80 : 20, 70, way ? 88 : 12, 130);
              pen.lineTo(way * 100, 130);
              pen.fill();
            }
          }
          pen.restore();
        }
        pen.strokeStyle = css(mix(trim, '#ffffff', 0.25));
        pen.lineWidth = 7;
        pen.strokeRect(x + 3, y + 3, w - 6, h - 6);
        pen.beginPath();
        pen.moveTo(x, y + h * 0.48);
        pen.lineTo(x + w, y + h * 0.48);
        pen.stroke();
      }
    }
  });
}

/** An old brick house that starts below the roof we play on, with iron stairs down its front or a water tower on its top. */
export default definePiece({
  label: 'Brick house',
  startsAt: { x: -11, z: -0.8 },
  settings: {
    brick: { kind: 'color', label: 'Bricks', default: '#b4483f' },
    trim: { kind: 'color', label: 'Window frames', default: '#f0dcc8' },
    iron: { kind: 'color', label: 'Iron', default: '#24407e' },
    height: { kind: 'number', label: 'Height', default: 8, min: 0.5, max: 20, step: 0.1 },
    wide: { kind: 'number', label: 'How wide', default: 9, min: 3, max: 20, step: 0.5 },
    stairs: { kind: 'switch', label: 'Fire escape', default: true },
    tower: { kind: 'switch', label: 'Water tower', default: false },
    planks: { kind: 'color', label: 'Water tower', default: '#b87446' },
  },
  // The corner nearest the middle of the picture stands at its place, and it goes on outwards from there.
  build({ arena, places, settings }) {
    const { height, wide } = settings;
    const walls: BufferGeometry[] = [];
    const solid: BufferGeometry[] = [];
    for (const place of fromFence(arena, places)) {
      const way = place.x < 0 ? -1 : 1;
      const matrix = placeMatrix(place);
      const position: number[] = [];
      const uv: number[] = [];
      const color: number[] = [];
      const wall = (ax: number, az: number, bx: number, bz: number, light: number) => {
        const long = Math.hypot(bx - ax, bz - az) / (BAYS * BAY);
        for (const [t, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
          const up = y ? height : -BELOW;
          position.push(ax + (bx - ax) * t, up, az + (bz - az) * t);
          // Whole floors, counted from the top.
          uv.push(t * long, (up - height) / (FLOORS * FLOOR));
          // The street lights its foot, the sky its top.
          const shade = light * (0.8 + 0.2 * y);
          color.push(shade, shade * (0.94 + 0.04 * y), shade * (0.92 + 0.1 * y));
        }
      };
      const [inner, outer] = [0, way * wide];
      if (way < 0) {
        wall(outer, 0, inner, 0, 1);
        wall(inner, 0, inner, -DEEP, 0.62);
      } else {
        wall(inner, 0, outer, 0, 1);
        wall(inner, -DEEP, inner, 0, 0.8);
      }
      walls.push(new Geometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setAttribute('uv', new Float32BufferAttribute(uv, 2))
        .setAttribute('color', new Float32BufferAttribute(color, 3)).applyMatrix4(matrix));

      const put = (part: BufferGeometry, ink: Color | string) => solid.push(wood(part, ink).applyMatrix4(matrix));
      const middle = (way * wide) / 2;
      const cap = mix(settings.trim, settings.brick, 0.25);
      put(new BoxGeometry(wide + 0.24, 0.16, 0.3).translate(middle, height + 0.04, 0), cap);
      put(new BoxGeometry(wide + 0.1, 0.1, 0.2).translate(middle, height - 0.12, 0.02), settings.trim);
      put(new BoxGeometry(0.24, 0.16, DEEP).translate(0, height + 0.04, -DEEP / 2), cap);
      put(new BoxGeometry(wide, 0.05, DEEP).translate(middle, height - 0.1, -DEEP / 2), '#4b5684');

      if (settings.stairs) {
        const iron = new Color(settings.iron);
        const light = mix(settings.iron, '#9cc0ff', 0.4);
        const [from, long, deep] = [0.42, 2.3, 0.62];
        for (let floor = 0; height - floor * FLOOR > -3; floor++) {
          const y = height - (floor + 1) * FLOOR + 0.2;
          const x = way * (from + long / 2);
          put(new BoxGeometry(long, 0.055, deep).translate(x, y, deep / 2), light);
          for (const rail of [0.24, 0.5]) {
            put(new BoxGeometry(long, 0.035, 0.035).translate(x, y + rail, deep), rail > 0.4 ? light : iron);
            for (const end of [-0.5, 0.5]) put(new BoxGeometry(0.035, 0.035, deep).translate(x + end * long, y + rail, deep / 2), iron);
          }
          for (let i = 0; i <= 11; i++) put(new BoxGeometry(i % 11 ? 0.022 : 0.05, 0.5, 0.03).translate(x + (i / 11 - 0.5) * long, y + 0.25, deep), iron);
          // Stairs up to the next landing, one way and then the other.
          const lean = floor % 2 ? 1 : -1;
          const [run, rise] = [long * 0.62, FLOOR];
          for (const z of [deep * 0.42, deep * 0.86]) {
            put(new BoxGeometry(Math.hypot(run, rise), 0.05, 0.03).rotateZ(lean * Math.atan2(rise, run)).translate(x, y + rise / 2, z), light);
          }
          for (let i = 1; i < 8; i++) put(new BoxGeometry(0.2, 0.025, deep * 0.44).translate(x + lean * (i / 8 - 0.5) * run, y + (i / 8) * rise, deep * 0.64), iron);
          // A pot of flowers on the corner.
          const pot = x - way * long * (floor % 2 ? 0.4 : -0.36);
          put(new CylinderGeometry(0.11, 0.08, 0.17, 8).translate(pot, y + 0.11, deep * 0.75), '#e0783f');
          for (const [dx, dy, ink] of [[-0.07, 0.27, '#48a860'], [0.07, 0.25, '#6cc070'], [0, 0.34, '#ff7a9a'], [0.09, 0.35, '#ffd84a'], [-0.09, 0.36, '#ff7a9a']] as const) {
            put(new SphereGeometry(0.075, 6, 5).translate(pot + dx, y + dy, deep * 0.75), ink);
          }
        }
      }
      if (settings.tower) {
        const [x, z] = [way * 1.28, -1.2];
        const [legs, round, tall] = [0.62, 0.74, 1.08];
        const dark = mix(settings.iron, '#1a1f40', 0.4);
        for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          put(new CylinderGeometry(0.045, 0.055, legs, 6).translate(x + dx * 0.46, height + legs / 2, z + dz * 0.46), dark);
        }
        for (const angle of [0.55, -0.55]) put(new BoxGeometry(1.08, 0.04, 0.04).rotateZ(angle).translate(x, height + legs / 2, z + 0.46), dark);
        put(new CylinderGeometry(round + 0.06, round + 0.06, 0.08, 18).translate(x, height + legs, z), dark);
        // Planks: thin wedges side by side, no two of quite the same brown.
        const random = repeatable(83);
        const count = 26;
        for (let i = 0; i < count; i++) {
          const angle = (i / count) * Math.PI * 2;
          const ink = mix(settings.planks, i % 2 ? '#ffd0a0' : '#5a2c3c', random(0.02, 0.2));
          put(new BoxGeometry(((Math.PI * 2 * round) / count) * 1.06, tall, 0.06).translate(0, 0, round - 0.02).rotateY(angle).translate(x, height + legs + tall / 2 + 0.02, z), ink);
        }
        for (const share of [0.12, 0.36, 0.62, 0.88]) put(new CylinderGeometry(round + 0.035, round + 0.035, 0.045, 20, 1, true).translate(x, height + legs + tall * share, z), dark);
        put(new ConeGeometry(round + 0.16, 0.46, 20).translate(x, height + legs + tall + 0.24, z), mix(settings.iron, '#b8d4ff', 0.45));
        put(new SphereGeometry(0.07, 8, 6).translate(x, height + legs + tall + 0.5, z), '#ffd04a');
        // A ladder up its side.
        for (const dx of [-0.09, 0.09]) put(new BoxGeometry(0.025, tall + legs, 0.025).translate(x - way * 0.34 + dx, height + (tall + legs) / 2, z + round - 0.02), dark);
        for (let i = 0; i < 9; i++) put(new BoxGeometry(0.2, 0.022, 0.022).translate(x - way * 0.34, height + 0.1 + i * 0.19, z + round - 0.02), dark);
      }
    }
    const map = facade(settings.brick, settings.trim);
    map.wrapS = map.wrapT = RepeatWrapping;
    return { object: new Group().add(new Mesh(joined(walls), new MeshBasicMaterial({ map, vertexColors: true })), new Mesh(joined(solid), toon())) };
  },
});
