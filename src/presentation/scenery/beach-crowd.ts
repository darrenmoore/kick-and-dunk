import {
  type BufferGeometry, Color, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import { definePiece } from '../arena/piece.ts';
import { bottomOfPicture, halfWidthAt, sightLine } from './shared/backdrop.ts';
import { flower } from './shared/blossom.ts';
import { css, drawn, joined, mix, moving, painted, repeatable } from './shared/build.ts';
import { HOPPING } from './shared/excited.ts';

type Pen = CanvasRenderingContext2D;

const CELL = 256;
/** A person's picture is this much higher than it is wide, so that a shirt goes on down behind the row in front. */
const TALL = 2.2;
const LOOKS = 10;
/** A maraca, a tambourine, a coconut with a straw, an ice lolly, a feather fan and a pennant. */
const HELD = 6;
const BIGGEST = 1.1;
/** How far they fling themselves up when the wave comes by, and how long it is on its way. */
const LIFT = 0.2;
const ACROSS = 1.1;
const WAVES = 3;
const EACH = 1.25;
const OVER = ACROSS + WAVES * EACH;
/** Where a raised hand is in the picture of a person, as parts of its width and height from the middle. */
const HAND = { x: 0.33, y: 0.36 };
/** What they hold is this big, and reaches this far above the hand. */
const THING = { wide: 0.46, tall: 0.56, above: 0.36 };
const SPARE = 0.12;
/** Brought this much of the way to the camera, which looks the same, or on a tall screen the ground cuts off their shirts. */
const NEARER = 0.8;

const round = (pen: Pen, x: number, y: number, rx: number, ry = rx) => {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  pen.fill();
};

const SKINS = ['#8f5836', '#d99a68', '#6b402a', '#b87848', '#f0c098', '#a5683e', '#7a4a30', '#e2ab7c', '#c98a5c', '#8f5836'] as const;
const HAIRS = ['#3a2028', '#5a2e22', '#1e1420', '#2e1a24', '#c87a3a', '#2a1a24', '#1e1420', '#8a4a2c', '#2a1a24', '#4a2a24'] as const;
/** Which of the looks has a child on its shoulders. */
const SHOULDERS = 3;

function arm(pen: Pen, x: number, skin: string, shirt: string | undefined) {
  const way = x > 50 ? 1 : -1;
  pen.lineCap = pen.lineJoin = 'round';
  pen.lineWidth = 8.5;
  pen.strokeStyle = skin;
  pen.beginPath();
  pen.moveTo(x - way * 7, 88);
  pen.quadraticCurveTo(x + way * 5, 60, x, 21);
  pen.stroke();
  if (shirt) {
    pen.lineWidth = 15;
    pen.strokeStyle = shirt;
    pen.beginPath();
    pen.moveTo(x - way * 7, 90);
    pen.lineTo(x + way * 0.5, 68);
    pen.stroke();
  }
  pen.fillStyle = skin;
  round(pen, x, 16, 7.5);
}

/** Someone from behind on a hot day, in a box 100 wide and 220 high. Even looks have a hand up, some of them both. */
function person(pen: Pen, look: number, shirt: string) {
  const skin = SKINS[look % SKINS.length] ?? SKINS[0];
  const hair = HAIRS[look % HAIRS.length] ?? HAIRS[0];
  const pale = css(mix(shirt, '#fff8e0', 0.72));
  const sleeves = look % 4 !== 2;
  if (look % 2 === 0) arm(pen, 83, skin, sleeves ? shirt : undefined);
  if (look === 4 || look === 8) arm(pen, 17, skin, sleeves ? shirt : undefined);
  pen.fillStyle = skin;
  pen.beginPath();
  pen.moveTo(9, 221);
  pen.lineTo(10, 108);
  pen.bezierCurveTo(10, 78, 22, 69, 42, 66);
  pen.lineTo(58, 66);
  pen.bezierCurveTo(78, 69, 90, 78, 90, 108);
  pen.lineTo(91, 221);
  pen.fill();
  pen.fillStyle = shirt;
  pen.beginPath();
  if (sleeves) {
    pen.moveTo(8, 221);
    pen.lineTo(9, 110);
    pen.bezierCurveTo(9, 76, 22, 68, 40, 65);
    pen.quadraticCurveTo(50, 73, 60, 65);
    pen.bezierCurveTo(78, 68, 91, 76, 91, 110);
    pen.lineTo(92, 221);
  } else {
    // A vest, or the straps of a summer dress.
    pen.moveTo(18, 221);
    pen.lineTo(19, 104);
    pen.quadraticCurveTo(27, 92, 27, 69);
    pen.lineTo(37, 66);
    pen.quadraticCurveTo(50, 100, 63, 66);
    pen.lineTo(73, 69);
    pen.quadraticCurveTo(73, 92, 81, 104);
    pen.lineTo(82, 221);
  }
  pen.fill();
  pen.save();
  pen.clip();
  if (look % 5 === 0) for (let y = 76; y < 200; y += 17) { pen.fillStyle = pale; pen.fillRect(0, y, 100, 6.5); }
  if (look % 5 === 1) for (const [x, y] of [[25, 92], [48, 104], [72, 90], [34, 124], [64, 126], [82, 112], [18, 116]] as const) flower(pen, x, y, 9, pale, shirt);
  if (look % 5 === 3) for (const [x, y] of [[24, 88], [44, 100], [66, 88], [84, 100], [32, 116], [56, 120], [76, 118]] as const) { pen.fillStyle = pale; round(pen, x, y, 4); }
  pen.restore();
  pen.fillStyle = skin;
  pen.fillRect(43, 54, 14, 14);
  round(pen, 31, 44, 4, 6);
  round(pen, 69, 44, 4, 6);
  pen.fillStyle = hair;
  round(pen, 50, 39, 19, 20);
  const extras: readonly (() => void)[] = [
    // Big curls.
    () => { for (let i = 0; i < 12; i++) round(pen, 50 + Math.cos(i * 0.62 + 2.6) * 22, 35 + Math.sin(i * 0.62 + 2.6) * 19, 9.5); round(pen, 50, 34, 23, 22); },
    // A wide straw hat with a ribbon.
    () => {
      pen.fillStyle = '#f2cf7a';
      round(pen, 50, 35, 35, 12);
      pen.fillStyle = '#d9a94e';
      round(pen, 50, 32, 20, 8);
      pen.fillStyle = '#ff4f86';
      round(pen, 50, 29, 19.5, 8);
      pen.fillStyle = '#f6da90';
      round(pen, 50, 23, 18, 12);
    },
    // A cap the right way round, for once.
    () => { pen.fillStyle = '#ffcb22'; round(pen, 50, 31, 21, 16); pen.fillRect(29, 31, 42, 7); pen.fillStyle = '#17a89c'; round(pen, 50, 16, 3.5); pen.fillRect(29, 35, 42, 3.5); pen.fillStyle = hair; pen.beginPath(); pen.arc(50, 38, 8, Math.PI, 0); pen.fill(); },
    () => {},
    // Feathers for carnival, on a band of gold.
    () => {
      for (let i = 0; i < 7; i++) {
        pen.save();
        pen.translate(50, 34);
        pen.rotate((i / 6 - 0.5) * 2.3);
        pen.fillStyle = ['#ff2f86', '#ffcb22', '#17c4ba'][i % 3] ?? '#ff2f86';
        round(pen, 0, -23, 6.5, 13);
        pen.restore();
      }
      pen.fillStyle = hair;
      round(pen, 50, 41, 19, 18);
      pen.strokeStyle = '#ffcb22';
      pen.lineWidth = 5;
      pen.beginPath();
      pen.arc(50, 40, 19, Math.PI * 1.08, Math.PI * 1.92);
      pen.stroke();
    },
    // Two tails with ribbons, hanging down: high up and round they look like the ears of a bear.
    () => {
      for (const way of [-1, 1]) {
        pen.save();
        pen.translate(50 + way * 24, 52);
        pen.rotate(way * -0.35);
        pen.fillStyle = hair;
        round(pen, 0, 0, 7.5, 17);
        pen.restore();
        pen.fillStyle = '#ff5a7e';
        round(pen, 50 + way * 19, 38, 4.6);
      }
      pen.strokeStyle = css(mix(hair, skin, 0.7));
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(50, 20);
      pen.lineTo(50, 56);
      pen.stroke();
    },
    // Plaits with beads.
    () => { for (let i = 0; i < 6; i++) { const x = 33 + i * 6.8; pen.fillStyle = hair; pen.fillRect(x - 2.6, 44, 5.2, 34); pen.fillStyle = ['#ffcb22', '#17c4ba', '#ff5a7e'][i % 3] ?? '#ffcb22'; round(pen, x, 79, 3.6); } },
    // Long hair with a big flower.
    () => { round(pen, 50, 47, 23, 27); pen.fillRect(28, 46, 44, 42); flower(pen, 68, 30, 12, '#ff5a96', '#ffd23e'); },
    // A bun.
    () => { round(pen, 50, 15, 10.5); pen.fillStyle = '#17c4ba'; round(pen, 50, 23.5, 9, 3); },
    // A sunhat for a small one.
    () => { pen.fillStyle = '#ffffff'; round(pen, 50, 36, 28, 10); round(pen, 50, 29, 20, 15); pen.fillStyle = '#2f9af0'; pen.fillRect(30, 31, 40, 4.5); },
  ];
  extras[look]?.();
}

/** Someone with a small child on their shoulders, who has the best view of all. */
function withChild(pen: Pen, shirt: string, childs: string) {
  pen.save();
  pen.translate(50, 220);
  pen.scale(0.94, 0.94);
  pen.translate(-50, -190);
  person(pen, SHOULDERS, shirt);
  pen.restore();
  pen.save();
  pen.translate(50, 0);
  const skin = SKINS[SHOULDERS];
  // Legs over the shoulders, then a small back, two arms in the air, and a head.
  pen.lineCap = 'round';
  pen.strokeStyle = skin;
  pen.lineWidth = 11;
  for (const way of [-1, 1]) { pen.beginPath(); pen.moveTo(way * 9, 72); pen.quadraticCurveTo(way * 25, 76, way * 21, 106); pen.stroke(); }
  pen.lineWidth = 6.5;
  for (const way of [-1, 1]) { pen.beginPath(); pen.moveTo(way * 13, 52); pen.quadraticCurveTo(way * 31, 40, way * 30, 16); pen.stroke(); pen.fillStyle = skin; round(pen, way * 30, 13, 5.5); }
  pen.fillStyle = childs;
  pen.beginPath();
  pen.roundRect(-16, 42, 32, 38, 12);
  pen.fill();
  pen.fillStyle = skin;
  round(pen, -14, 28, 3, 4.5);
  round(pen, 14, 28, 3, 4.5);
  pen.fillStyle = HAIRS[SHOULDERS];
  round(pen, 0, 25, 14.5, 15.5);
  for (const way of [-1, 1]) { pen.fillStyle = HAIRS[SHOULDERS]; round(pen, way * 18, 34, 5, 10); pen.fillStyle = '#ffcb22'; round(pen, way * 14, 25, 3.4); }
  pen.restore();
}

/** One of them in the sun, which comes from the left. */
function lit(look: number, shirts: readonly string[]): HTMLCanvasElement {
  const layer = () => {
    const canvas = document.createElement('canvas');
    canvas.width = CELL;
    canvas.height = CELL * TALL;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw the scenery');
    return { canvas, pen };
  };
  const shirt = (n: number) => shirts[n % shirts.length] ?? '#ff4f86';
  const plain = layer();
  plain.pen.scale(CELL / 100, CELL / 100);
  if (look === SHOULDERS) withChild(plain.pen, shirt(look), shirt(look + 1));
  else person(plain.pen, look, shirt(look));
  plain.pen.globalCompositeOperation = 'source-atop';
  const sun = plain.pen.createLinearGradient(14, 8, 86, 70);
  sun.addColorStop(0, 'rgb(255 240 180 / 0.34)');
  sun.addColorStop(0.48, 'rgb(255 200 140 / 0)');
  sun.addColorStop(1, 'rgb(90 30 110 / 0.34)');
  plain.pen.fillStyle = sun;
  plain.pen.fillRect(0, 0, 100, 100 * TALL);

  // The same shape less itself a little to the lower right leaves a bright line where the sun is.
  const rim = layer();
  rim.pen.drawImage(plain.canvas, 0, 0);
  rim.pen.globalCompositeOperation = 'destination-out';
  rim.pen.drawImage(plain.canvas, 5, 5);
  rim.pen.globalCompositeOperation = 'source-in';
  rim.pen.fillStyle = '#fff2b8';
  rim.pen.fillRect(0, 0, CELL, CELL * TALL);

  const edge = layer();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    edge.pen.drawImage(plain.canvas, Math.cos(angle) * 4, Math.sin(angle) * 4);
  }
  edge.pen.globalCompositeOperation = 'source-in';
  edge.pen.fillStyle = '#3a1c4a';
  edge.pen.fillRect(0, 0, CELL, CELL * TALL);
  edge.pen.globalCompositeOperation = 'source-over';
  edge.pen.drawImage(plain.canvas, 0, 0);
  edge.pen.globalAlpha = 0.6;
  edge.pen.drawImage(rim.canvas, 0, 0);
  return edge.canvas;
}

const HELD_SIZE = { wide: 160, tall: 195 };

/** What they hold up. The hand is at the bottom in the middle, 125 from the top. */
const things = () => drawn(HELD_SIZE.wide * HELD, HELD_SIZE.tall, (pen) => {
  const edge = '#3a1c4a';
  const ink = (color: string, draw: () => void) => {
    pen.beginPath();
    draw();
    pen.fillStyle = color;
    pen.strokeStyle = edge;
    pen.lineWidth = 6;
    pen.stroke();
    pen.fill();
  };
  const draws: readonly (() => void)[] = [
    // A maraca with stripes.
    () => {
      ink('#a8703c', () => pen.roundRect(-6, 0, 12, 82, 5));
      ink('#ff3f7e', () => pen.ellipse(0, -28, 32, 38, 0, 0, 7));
      pen.save();
      pen.clip();
      pen.fillStyle = '#ffcb22';
      pen.fillRect(-40, -44, 80, 13);
      pen.fillStyle = '#17c4ba';
      pen.fillRect(-40, -22, 80, 11);
      pen.restore();
    },
    // A tambourine with ribbons.
    () => {
      for (const [x, color] of [[-34, '#17c4ba'], [-20, '#ffcb22'], [22, '#ff3f7e'], [36, '#7a3ad0']] as const) ink(color, () => { pen.moveTo(x - 7, 0); pen.quadraticCurveTo(x + 9, 32, x - 4, 64); pen.lineTo(x + 10, 60); pen.quadraticCurveTo(x + 22, 30, x + 7, 0); });
      ink('#ff8a1e', () => pen.ellipse(0, -20, 54, 50, 0, 0, 7));
      pen.fillStyle = '#fff6e0';
      round(pen, 0, -20, 41, 37);
      for (let i = 0; i < 8; i++) { pen.fillStyle = '#ffe28a'; round(pen, Math.cos(i * 0.785) * 48, -20 + Math.sin(i * 0.785) * 44, 6.5); }
      pen.fillStyle = '#17c4ba';
      for (let i = 0; i < 6; i++) round(pen, Math.cos(i * 1.047) * 18, -20 + Math.sin(i * 1.047) * 16, 6);
    },
    // A green coconut with a straw and a paper sunshade.
    () => {
      ink('#ff4f86', () => { pen.moveTo(8, -20); pen.lineTo(30, -80); pen.lineTo(38, -77); pen.lineTo(18, -18); });
      ink('#5cbf4a', () => pen.ellipse(0, 12, 42, 40, 0, 0, 7));
      pen.fillStyle = '#fff8e6';
      round(pen, 0, -14, 25, 10);
      ink('#ffcb22', () => { pen.moveTo(-52, -36); pen.quadraticCurveTo(-24, -80, 6, -46); });
      pen.fillStyle = '#8fe070';
      round(pen, -17, 12, 7, 14);
    },
    // A lolly in three colours.
    () => {
      ink('#f0d29a', () => pen.roundRect(-6, 0, 12, 66, 5));
      ink('#ffcb22', () => pen.roundRect(-26, -84, 52, 92, 26));
      pen.save();
      pen.clip();
      pen.fillStyle = '#ff7a2e';
      pen.fillRect(-30, -56, 60, 30);
      pen.fillStyle = '#ff3f7e';
      pen.fillRect(-30, -28, 60, 40);
      pen.restore();
      pen.fillStyle = 'rgb(255 255 255 / 0.6)';
      round(pen, -13, -58, 5, 14);
    },
    // A fan of feathers.
    () => {
      for (let i = 0; i < 7; i++) {
        pen.save();
        pen.translate(0, 22);
        pen.rotate((i / 6 - 0.5) * 2.1);
        ink(['#ff2f86', '#ff8a1e', '#7a3ad0', '#17c4ba'][i % 4] ?? '#ff2f86', () => pen.ellipse(0, -66, 17, 42, 0, 0, 7));
        pen.fillStyle = '#ffe28a';
        round(pen, 0, -90, 7);
        pen.restore();
      }
      ink('#ffcb22', () => pen.arc(0, 20, 15, 0, 7));
    },
    // A pennant with a sun on it.
    () => {
      ink('#a8703c', () => pen.roundRect(-5, -92, 10, 166, 4));
      ink('#17a8c8', () => { pen.moveTo(5, -90); pen.lineTo(72, -58); pen.lineTo(5, -26); pen.closePath(); });
      pen.fillStyle = '#ffd23e';
      round(pen, 25, -58, 13);
    },
  ];
  draws.forEach((draw, i) => {
    pen.setTransform(1, 0, 0, 1, (i + 0.5) * HELD_SIZE.wide, 108);
    draw();
  });
});

/** A crowd on a hot day, of every age and kind, with straw hats, feathers and shakers. Their wave goes round at a goal. */
export default definePiece({
  label: 'Beach crowd',
  settings: {
    rows: { kind: 'number', label: 'Rows', default: 4, min: 2, max: 5, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    holding: { kind: 'number', label: 'How many hold something', default: 0.8, min: 0, max: 1, step: 0.05 },
    shirtOne: { kind: 'color', label: 'First shirt', default: '#ff9a2e' },
    shirtTwo: { kind: 'color', label: 'Second shirt', default: '#16aaa4' },
    shirtThree: { kind: 'color', label: 'Third shirt', default: '#f04f8a' },
    shirtFour: { kind: 'color', label: 'Fourth shirt', default: '#f2c230' },
    shirtFive: { kind: 'color', label: 'Fifth shirt', default: '#7a58d0' },
    shade: { kind: 'color', label: 'Shade nearest to us', default: '#8a5a9a' },
  },
  build({ arena, settings, quality }) {
    const object = new Group();
    // A camera down among them (showcase.ts) would see nothing but their backs.
    if (arena.camera.height < cfg('arenas.limits.cameraHeight').min) return { object };
    const random = repeatable(71);
    const { size } = settings;
    const shirts = [settings.shirtOne, settings.shirtTwo, settings.shirtThree, settings.shirtFour, settings.shirtFive];
    const rows = quality === 'low' ? Math.min(3, settings.rows) : settings.rows;
    const edgeOfPitch = arena.pitch.width / 2 + 0.2;
    const hidesNothingBelow = sightLine(arena, edgeOfPitch, 0);
    const frontRow = Math.max(bottomOfPicture(arena) + 0.2, edgeOfPitch + 0.5);

    interface Copy { at: Matrix4; shade: Color; look: number; beat: number }
    const bodies: Copy[] = [];
    const held: Copy[] = [];
    const stands: BufferGeometry[] = [];
    const tilted = new Matrix4();
    // The nearest row first, so that what it hides is never worked out.
    for (let row = rows - 1; row >= 0; row--) {
      const near = Math.min(1, row / 2);
      const big = size * (1 + near * 0.9);
      const shade = new Color('#ffffff').lerp(new Color(settings.shade), near * 0.62);
      const z = frontRow + row * 0.55 * size;
      const reach = halfWidthAt(arena, z);
      const tilt = -Math.atan2(arena.camera.height, arena.camera.distance - z);
      // Even the highest hand has to stay under the edge of the pitch when they jump.
      const y = hidesNothingBelow(z) - ((HAND.y + SPARE + LIFT) * BIGGEST * big) / Math.cos(tilt) - row * 0.16 * size;
      tilted.makeRotationX(tilt);
      let bag: number[] = [];
      for (let x = -reach + random(0, big); x < reach; x += random(0.6, 1.06) * big) {
        // Everybody once before anybody again, so that nobody sees twins.
        if (!bag.length) bag = Array.from({ length: LOOKS }, (_, i) => i);
        const look = bag.splice(Math.floor(random(0, Math.max(1, bag.length - 3))), 1)[0] ?? 0;
        // They all sway to the same drums, but nobody quite together.
        const beat = (row % 2) * Math.PI + random(-0.5, 0.5);
        const holds = look % 2 === 0 && random(0, 1) < settings.holding;
        const tall = random(0.82, BIGGEST) * big;
        // Whoever holds something stands lower, so that it reaches no higher than the hands of the others.
        const low = holds ? (THING.above - SPARE) * tall : 0;
        // Down along the cloth behind them: straight down would put them behind it.
        const lower = new Matrix4().makeTranslation(0, random(-0.24, 0) * big * Math.cos(tilt) - low, 0);
        const at = new Matrix4().makeTranslation(x, y, z + random(0, 0.1))
          .multiply(tilted).multiply(lower).scale(new Vector3(random(0, 1) > 0.5 ? 1 : -1, 1, 1).multiplyScalar(tall / size));
        // A touch of another colour on each, on skin and shirt alike.
        const tint = new Color().setHSL(random(0, 1), 0.5, random(0.8, 0.95));
        bodies.push({ at, shade: shade.clone().multiply(tint), look, beat });
        if (!holds) continue;
        held.push({
          at: at.clone().multiply(new Matrix4().makeTranslation(HAND.x * size, HAND.y * size, 0.03)).multiply(new Matrix4().makeRotationZ(random(-0.2, 0.2))),
          shade: shade.clone().lerp(new Color('#ffffff'), 0.25), look: Math.floor(random(0, HELD)), beat,
        });
      }
      stands.push(painted(new PlaneGeometry(reach * 2, 8), mix('#7a3f6a', settings.shade, 0.3).multiply(shade))
        .translate(0, -4 - 1.35 * big, -0.02).applyMatrix4(tilted).translate(0, y, z));
    }
    const behind = new Mesh(joined(stands), new MeshBasicMaterial({ vertexColors: true }));
    // After the people, so that it is only worked out where it shows between them.
    behind.renderOrder = 1;
    object.add(behind);

    const { height: up, distance } = arena.camera;
    object.applyMatrix4(new Matrix4().makeTranslation(0, up * (1 - NEARER), distance * (1 - NEARER)).scale(new Vector3().setScalar(NEARER)));

    const since = { value: OVER };
    const way = { value: 1 };
    const excited = { value: 0 };
    const cheer = { value: 0 };
    const reach = halfWidthAt(arena, frontRow) * 0.8;
    // Up when the wave gets to them, three times over, and swaying from side to side all the while.
    const move = `
      float late = since - ${ACROSS.toFixed(2)} * (0.5 - 0.5 * way * instanceMatrix[3].x / ${reach.toFixed(2)});
      float up = late > 0.0 && late < ${(WAVES * EACH).toFixed(2)} ? pow(sin(late * ${(Math.PI / EACH).toFixed(4)}), 2.0) : 0.0;
      transformed.x += ${(size * 0.035).toFixed(3)} * sin(time * 2.1 + beat) * (1.0 + 0.5 * uv.y);
      transformed.y += ${size.toFixed(2)} * (0.014 * abs(sin(time * 2.1 + beat)) + ${LIFT.toFixed(2)} * max(up, 0.6 * ${HOPPING} * abs(sin(time * 4.8 + beat))));`;
    const times: { value: number }[] = [];
    const add = (what: readonly Copy[], geometry: PlaneGeometry, map: MeshBasicMaterial['map'], looks: number, extra: string) => {
      geometry.setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(what, ({ beat }) => beat), 1));
      geometry.setAttribute('look', new InstancedBufferAttribute(Float32Array.from(what, ({ look }) => look), 1));
      if (map) map.anisotropy = 1;
      const mesh = new InstancedMesh(geometry, new MeshBasicMaterial({ map, alphaTest: 0.5, side: DoubleSide }), what.length);
      what.forEach(({ at, shade }, i) => {
        mesh.setMatrixAt(i, at);
        mesh.setColorAt(i, shade);
      });
      times.push(moving(mesh.material, `vMapUv.x = (vMapUv.x + look) / ${looks.toFixed(1)};${move}${extra}`, { uniforms: { since, way, cheer, excited }, attributes: ['beat', 'look'] }));
      object.add(mesh);
    };
    const people = drawn(CELL * LOOKS, CELL * TALL, (pen) => {
      for (let look = 0; look < LOOKS; look++) pen.drawImage(lit(look, shirts), look * CELL, 0);
    });
    if (held.length) {
      add(held, new PlaneGeometry(THING.wide * size, THING.tall * size).translate(0, (THING.above - THING.tall / 2) * size, 0), things(), HELD,
        `transformed.x += position.y * (0.16 * sin(time * 4.2 + beat * 3.0) + 0.45 * up * sin(time * 19.0 + beat));`);
    }
    add(bodies, new PlaneGeometry(size, size * TALL).translate(0, (size * (1 - TALL)) / 2, 0), people, LOOKS, '');
    return {
      object,
      update(seconds) {
        for (const time of times) time.value += seconds;
        since.value = Math.min(OVER, since.value + seconds);
      },
      onExcited: (how) => void (excited.value = how),
      onScore(side) {
        since.value = 0;
        way.value = side === 'left' ? -1 : 1;
      },
    };
  },
});
