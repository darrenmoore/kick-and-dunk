import {
  type BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import { definePiece } from '../arena/piece.ts';
import { bottomOfPicture, halfWidthAt, sightLine } from './shared/backdrop.ts';
import { flower } from './shared/blossom.ts';
import { css, drawn, joined, mix, moving, painted, repeatable } from './shared/build.ts';
import { HOPPING } from './shared/excited.ts';

const CELL = 256;
/** A person's picture is this much higher than it is wide, so that a coat goes on down behind the row in front. */
const TALL = 2.2;
const LOOKS = 8;
const FANS = 4;
const JUMP = 0.18;
const BIGGEST = 1.1;
const CHEERS = 4;
/**
 * They are drawn this much nearer the camera and as much smaller, which looks the same. Where they would really be, their coats
 * sink into the ground, and a squarer window shows grass under them.
 */
const NEARER = 0.78;
/** Where a raised hand is in the picture of a person, as parts of its width and height from the middle. */
const HAND = { x: 0.33, y: 0.36 };

/** Someone from behind, head and shoulders, in a box 100 wide and 220 high. Even looks have a hand up, for a fan. */
function person(pen: CanvasRenderingContext2D, look: number, coat: string) {
  const round = (x: number, y: number, rx: number, ry = rx) => {
    pen.beginPath();
    pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    pen.fill();
  };
  const skin = ['#f2c39a', '#e0a577', '#f6d0ae', '#b97a50'][look % 4] ?? '#f2c39a';
  const hair = ['#3a2a3e', '#8a4a34', '#2e2a44', '#6b3a2c', '#3a2a3e', '#93483c', '#2e2a44', '#a8683a'][look] ?? '#3a2a3e';
  const dark = css(mix(coat, '#2a1a4a', 0.35));
  if (look % 2 === 0) {
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = 15;
    pen.strokeStyle = coat;
    pen.beginPath();
    pen.moveTo(76, 86);
    pen.lineTo(87, 58);
    pen.stroke();
    pen.lineWidth = 8;
    pen.strokeStyle = skin;
    pen.beginPath();
    pen.moveTo(87, 56);
    pen.lineTo(83, 20);
    pen.stroke();
    pen.fillStyle = skin;
    round(83, 15, 7);
  }
  pen.fillStyle = coat;
  pen.beginPath();
  pen.moveTo(8, 221);
  pen.lineTo(9, 110);
  pen.bezierCurveTo(9, 76, 22, 68, 42, 65);
  pen.lineTo(58, 65);
  pen.bezierCurveTo(78, 68, 91, 76, 91, 110);
  pen.lineTo(92, 221);
  pen.fill();
  // A festival coat: a dark collar, a line across the shoulders and a flower on the back.
  pen.fillStyle = dark;
  pen.beginPath();
  pen.moveTo(36, 65);
  pen.quadraticCurveTo(50, 78, 64, 65);
  pen.lineTo(60, 63);
  pen.lineTo(40, 63);
  pen.fill();
  flower(pen, 50, 93, 12, css(mix(coat, '#fff0d2', 0.62)), css(mix(coat, '#ffd23e', 0.6)));
  pen.fillStyle = skin;
  pen.fillRect(43, 55, 14, 13);
  round(31, 44, 4, 6);
  round(69, 44, 4, 6);
  pen.fillStyle = hair;
  round(50, 39, 19, 20);
  const extras: readonly (() => void)[] = [
    () => {
      // A narrow dotted headband with its knot to one side. White, with its ends hanging in the middle, it looked like teeth.
      pen.lineWidth = 4.6;
      pen.strokeStyle = '#d0664a';
      for (const [toX, toY] of [[76, 47], [72, 53]] as const) {
        pen.beginPath();
        pen.moveTo(64, 34);
        pen.quadraticCurveTo(71, 37, toX, toY);
        pen.stroke();
      }
      pen.beginPath();
      pen.moveTo(31.5, 36);
      pen.quadraticCurveTo(50, 41, 68.5, 33);
      pen.stroke();
      pen.fillStyle = '#ffe9c8';
      for (const [x, y] of [[36, 37.4], [43, 38.3], [50, 38.2], [57, 37]] as const) round(x, y, 1.1);
      pen.fillStyle = '#d0664a';
      round(64, 34.5, 3.8);
    },
    () => { round(50, 16, 10); pen.fillStyle = '#ff6fa8'; round(60, 20, 4.5); round(41, 21, 4.5); },
    () => { pen.fillStyle = '#e9c983'; round(50, 34, 32, 11); pen.fillStyle = '#d3a95f'; round(50, 27, 17, 12); pen.fillStyle = '#e2503c'; pen.fillRect(33, 30, 34, 4); },
    () => { round(50, 45, 22, 24); pen.fillStyle = '#ffd23e'; round(66, 26, 5); },
    () => { for (const [x, y] of [[36, 24], [45, 18], [56, 18], [65, 25]] as const) round(x, y, 8, 10); },
    () => { round(29, 24, 9); round(71, 24, 9); pen.fillStyle = '#ff5a6e'; pen.fillRect(33, 26, 6, 5); pen.fillRect(61, 26, 6, 5); },
    () => { pen.fillStyle = '#7f86a8'; round(50, 31, 21, 15); pen.fillRect(29, 32, 42, 6); },
    () => { round(50, 72, 8, 24); pen.fillStyle = '#ffd23e'; pen.fillRect(43, 56, 14, 5); },
  ];
  extras[look]?.();
}

/** One of them with an edge like the players have, lit from the left. */
function lit(look: number, coat: string): HTMLCanvasElement {
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = CELL;
    canvas.height = CELL * TALL;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw the scenery');
    return { canvas, pen };
  };
  const plain = layer();
  plain.pen.scale(CELL / 100, CELL / 100);
  person(plain.pen, look, coat);
  plain.pen.globalCompositeOperation = 'source-atop';
  const sun = plain.pen.createLinearGradient(12, 10, 88, 60);
  sun.addColorStop(0, 'rgb(255 236 200 / 0.36)');
  sun.addColorStop(0.5, 'rgb(150 110 150 / 0.06)');
  sun.addColorStop(1, 'rgb(50 24 110 / 0.42)');
  plain.pen.fillStyle = sun;
  plain.pen.fillRect(0, 0, 100, 100 * TALL);

  const edge = layer();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    edge.pen.drawImage(plain.canvas, Math.cos(angle) * 4.5, Math.sin(angle) * 4.5);
  }
  edge.pen.globalCompositeOperation = 'source-in';
  edge.pen.fillStyle = '#2b1d4a';
  edge.pen.fillRect(0, 0, CELL, CELL * TALL);
  edge.pen.globalCompositeOperation = 'source-over';
  edge.pen.drawImage(plain.canvas, 0, 0);
  return edge.canvas;
}

/** Round paper fans, each with its own print. */
const fans = (coats: readonly string[]) => drawn(128 * FANS, 192, (pen) => {
  for (let i = 0; i < FANS; i++) {
    pen.setTransform(1, 0, 0, 1, i * 128, 0);
    const ink = coats[i % coats.length] ?? '#ff5a6e';
    pen.fillStyle = '#b98a50';
    pen.fillRect(59, 100, 10, 88);
    pen.beginPath();
    pen.arc(64, 60, 55, 0, 7);
    pen.fill();
    pen.save();
    pen.beginPath();
    pen.arc(64, 60, 50, 0, 7);
    pen.clip();
    pen.fillStyle = i % 2 ? '#f3e2c6' : ink;
    pen.fillRect(0, 0, 128, 128);
    if (i === 0) flower(pen, 64, 60, 36, '#f6e6cc', '#ffd23e');
    else if (i === 1) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.arc(64, 60, 26, 0, 7);
      pen.fill();
    } else if (i === 2) {
      pen.strokeStyle = '#f6e6cc';
      pen.lineWidth = 6;
      for (let y = 40; y < 130; y += 24) {
        for (let x = 0; x <= 128; x += 32) {
          for (const r of [18, 8]) { pen.beginPath(); pen.arc(x + (y % 48 ? 16 : 0), y, r, Math.PI, 0); pen.stroke(); }
        }
      }
    } else for (const [x, y, r] of [[44, 42, 20], [82, 54, 18], [56, 82, 18]] as const) flower(pen, x, y, r, ink, '#ffd23e');
    pen.restore();
  }
});

/** People who came to see the blossom and the match, in bright coats, waving paper fans. */
export default definePiece({
  label: 'Festival crowd',
  settings: {
    rows: { kind: 'number', label: 'Rows', default: 4, min: 2, max: 5, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    fans: { kind: 'number', label: 'Paper fans', default: 0.75, min: 0, max: 1, step: 0.05 },
    coatOne: { kind: 'color', label: 'First coat', default: '#7a4a78' },
    coatTwo: { kind: 'color', label: 'Second coat', default: '#2f8581' },
    coatThree: { kind: 'color', label: 'Third coat', default: '#9d88c4' },
    coatFour: { kind: 'color', label: 'Fourth coat', default: '#a5854f' },
    shade: { kind: 'color', label: 'Shade nearest to us', default: '#3a2d66' },
  },
  build({ arena, settings, quality }) {
    const object = new Group();
    // A camera down among them (showcase.ts) would see nothing but their backs.
    if (arena.camera.height < cfg('arenas.limits.cameraHeight').min) return { object };
    const random = repeatable(53);
    const { size } = settings;
    const coats = [settings.coatOne, settings.coatTwo, settings.coatThree, settings.coatFour];
    const rows = quality === 'low' ? Math.min(3, settings.rows) : settings.rows;
    const edgeOfPitch = arena.pitch.width / 2 + 0.2;
    const hidesNothingBelow = sightLine(arena, edgeOfPitch, 0);
    const frontRow = Math.max(bottomOfPicture(arena) + 0.2, edgeOfPitch + 0.5);

    const bodies: { at: Matrix4; shade: Color; look: number; beat: number }[] = [];
    const held: { at: Matrix4; shade: Color; look: number; beat: number }[] = [];
    const stands: BufferGeometry[] = [];
    const tilted = new Matrix4();
    // The nearest row first, so that what it hides is never worked out.
    for (let row = rows - 1; row >= 0; row--) {
      const near = Math.min(1, row / 2);
      const big = size * (1 + near * 0.9);
      const shade = new Color('#ffffff').lerp(new Color(settings.shade), 0.34 + near * 0.5);
      const z = frontRow + row * 0.55 * size;
      const reach = halfWidthAt(arena, z);
      const tilt = -Math.atan2(arena.camera.height, arena.camera.distance - z);
      // Even the highest hand in the highest jump has to stay under the edge of the pitch.
      const y = hidesNothingBelow(z) - ((HAND.y + 0.12 + JUMP) * BIGGEST * big) / Math.cos(tilt) - row * 0.2 * size;
      tilted.makeRotationX(tilt);
      let last = -1;
      for (let x = -reach + random(0, big); x < reach; x += random(0.55, 1.05) * big) {
        const beat = random(0, 6.28);
        let look = Math.floor(random(0, LOOKS));
        if (look === last) look = (look + 3) % LOOKS;
        last = look;
        // Up and down along the cloth behind them: straight down would put them behind it.
        const lower = new Matrix4().makeTranslation(0, random(-0.27, 0) * big, 0);
        const at = new Matrix4().makeTranslation(x, y, z + random(0, 0.1)).multiply(tilted).multiply(lower).scale(new Vector3().setScalar((random(0.82, BIGGEST) * big) / size));
        bodies.push({ at, shade, look, beat });
        // Fans reach higher than hands, so those nearest the pitch go without.
        if (look % 2 || row === 0 || random(0, 1) > settings.fans) continue;
        held.push({
          at: at.clone().multiply(new Matrix4().makeTranslation(HAND.x * size, HAND.y * size, 0.03)).multiply(new Matrix4().makeRotationZ(random(-0.3, 0.3))),
          shade: shade.clone().lerp(new Color('#ffffff'), 0.16), look: Math.floor(random(0, FANS)), beat,
        });
      }
      stands.push(painted(new PlaneGeometry(reach * 2, 8), mix('#5a4a80', settings.shade, 0.5).multiply(shade))
        .translate(0, -4 - 0.8 * big, -0.02).applyMatrix4(tilted).translate(0, y, z));
    }
    object.add(new Mesh(joined(stands), new MeshBasicMaterial({ vertexColors: true })));

    const { height: up, distance } = arena.camera;
    const nearer = new Matrix4().makeTranslation(0, up * (1 - NEARER), distance * (1 - NEARER)).scale(new Vector3().setScalar(NEARER));
    object.applyMatrix4(nearer);

    const cheer = { value: 0 };
    const excited = { value: 0 };
    const move = `
      transformed.y += ${size.toFixed(2)} * (0.022 * sin(time * 2.0 + beat) + ${HOPPING} * ${JUMP.toFixed(2)} * abs(sin(time * 5.0 + beat)));`;
    const times: { value: number }[] = [];
    const add = (what: typeof bodies, geometry: PlaneGeometry, map: MeshBasicMaterial['map'], looks: number, extra: string) => {
      geometry.setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(what, ({ beat }) => beat), 1));
      geometry.setAttribute('look', new InstancedBufferAttribute(Float32Array.from(what, ({ look }) => look), 1));
      if (map) map.anisotropy = 1;
      const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ map, alphaTest: 0.5 }), what.length);
      what.forEach(({ at, shade }, i) => {
        mesh.setMatrixAt(i, at);
        mesh.setColorAt(i, shade);
      });
      times.push(moving(mesh.material, `vMapUv.x = (vMapUv.x + look) / ${looks.toFixed(1)};${extra}${move}`, { uniforms: { cheer, excited }, attributes: ['beat', 'look'] }));
      object.add(mesh);
    };
    const people = drawn(CELL * LOOKS, CELL * TALL, (pen) => {
      for (let look = 0; look < LOOKS; look++) {
        pen.drawImage(lit(look, coats[(look * 3 + (look > 3 ? 1 : 0)) % coats.length] ?? settings.coatOne), look * CELL, 0);
      }
    });
    if (held.length) {
      add(held, new PlaneGeometry(0.34 * size, 0.51 * size).translate(0, 0.16 * size, 0), fans(coats), FANS,
        'transformed.x += position.y * (0.18 + 0.4 * cheer) * sin(time * (2.4 + 5.0 * cheer) + beat);');
    }
    add(bodies, new PlaneGeometry(size, size * TALL).translate(0, (size * (1 - TALL)) / 2, 0), people, LOOKS, '');
    return {
      object,
      update(seconds) {
        for (const time of times) time.value += seconds;
        cheer.value = Math.max(0, cheer.value - seconds / CHEERS);
      },
      onScore: () => void (cheer.value = 1),
      onExcited: (how) => void (excited.value = how),
    };
  },
});
