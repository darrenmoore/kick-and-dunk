import {
  type BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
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
const LOOKS = 8;
/** A paper lantern, another in the second colour, a leaf boat with a candle, and a round lantern on a stick. */
const HELD = 4;
const BIGGEST = 1.1;
/** How far everybody reaches up together at a goal, and the little hops on top of that. */
const LIFT = 0.15;
const HOP = 0.05;
const CHEERS = 4.5;
/** Where a raised hand is in the picture of a person, as parts of its width and height from the middle. */
const HAND = { x: 0.33, y: 0.36 };
/** What they hold is this big, and reaches this far above the hand. */
const LIGHT = { wide: 0.54, tall: 0.65, above: 0.38 };
/** Room above a hand that holds nothing. */
const SPARE = 0.12;

const round = (pen: Pen, x: number, y: number, rx: number, ry = rx) => {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  pen.fill();
};

/** Someone from behind, head and shoulders, in a box 100 wide and 220 high. Even looks have a hand up. */
function person(pen: Pen, look: number, shirt: string) {
  const skin = ['#d99a68', '#b8774a', '#e2ab7c', '#c98a5a'][look % 4] ?? '#d99a68';
  const hair = ['#2c1c30', '#231828', '#3a2230', '#2c1c30', '#231828', '#4a2a2c', '#2c1c30', '#352034'][look] ?? '#2c1c30';
  if (look % 2 === 0) {
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = 15;
    pen.strokeStyle = shirt;
    pen.beginPath();
    pen.moveTo(76, 88);
    pen.lineTo(86, 62);
    pen.stroke();
    pen.lineWidth = 8.5;
    pen.strokeStyle = skin;
    pen.beginPath();
    pen.moveTo(86.5, 58);
    pen.lineTo(83, 21);
    pen.stroke();
    pen.fillStyle = skin;
    round(pen, 83, 16, 7.5);
  }
  pen.fillStyle = shirt;
  pen.beginPath();
  pen.moveTo(8, 221);
  pen.lineTo(9, 110);
  pen.bezierCurveTo(9, 76, 22, 68, 42, 65);
  pen.lineTo(58, 65);
  pen.bezierCurveTo(78, 68, 91, 76, 91, 110);
  pen.lineTo(92, 221);
  pen.fill();
  // Little flowers printed all over, as on a holiday shirt.
  if (look % 3 === 0) {
    const print = css(mix(shirt, '#fff4d8', 0.6));
    for (const [x, y] of [[25, 92], [48, 104], [72, 90], [34, 124], [64, 126], [82, 112], [18, 116]] as const) flower(pen, x, y, 7, print, shirt);
  }
  pen.fillStyle = skin;
  pen.fillRect(43, 54, 14, 14);
  round(pen, 31, 44, 4, 6);
  round(pen, 69, 44, 4, 6);
  pen.fillStyle = hair;
  round(pen, 50, 39, 19, 20);
  /** Marigolds on a string, round the neck. */
  const garland = () => {
    for (let i = 0; i <= 10; i++) {
      const angle = Math.PI * (0.02 + (i / 10) * 0.96);
      pen.fillStyle = i % 5 === 2 ? '#fff6dc' : i % 2 ? '#ffb01e' : '#ff8a1a';
      round(pen, 50 - Math.cos(angle) * 23, 64 + Math.sin(angle) * 17, 5.2);
    }
  };
  const frangipani = (x: number, y: number, size: number, ink = '#fff8ee') => flower(pen, x, y, size, ink, '#ffc23a');
  const extras: readonly (() => void)[] = [
    // A palm-leaf hat, wide and flat with a round top.
    () => {
      pen.fillStyle = '#e6bd70';
      round(pen, 50, 34, 34, 11);
      pen.fillStyle = '#c9964a';
      round(pen, 50, 31, 19, 8);
      pen.fillStyle = '#f0cf8c';
      round(pen, 50, 25, 18, 12);
    },
    () => { round(pen, 50, 15, 10.5); frangipani(62, 20, 9); frangipani(51, 26, 8); garland(); },
    garland,
    () => { round(pen, 50, 47, 23, 27); pen.fillRect(28, 46, 44, 46); frangipani(69, 33, 10, '#ff8ac0'); },
    () => { for (const [x, y] of [[34, 27], [42, 18], [54, 16], [65, 23], [68, 34], [32, 38]] as const) round(pen, x, y, 9, 10); },
    () => { round(pen, 29, 25, 9.5); round(pen, 71, 25, 9.5); pen.fillStyle = '#ffd23e'; round(pen, 35, 31, 4); round(pen, 65, 31, 4); },
    () => { pen.fillStyle = '#ff6a4a'; round(pen, 50, 31, 21, 15); pen.fillRect(29, 31, 42, 6); garland(); },
    () => { round(pen, 50, 72, 8, 27); frangipani(50, 55, 9); },
  ];
  extras[look]?.();
}

/** One of them in the evening: warm light from the pitch along the top, and dusk further down. */
function lit(look: number, shirt: string, glow: string): HTMLCanvasElement {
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
  person(plain.pen, look, shirt);
  plain.pen.globalCompositeOperation = 'source-atop';
  const dusk = plain.pen.createLinearGradient(0, 10, 0, 130);
  dusk.addColorStop(0, 'rgb(255 190 110 / 0.14)');
  dusk.addColorStop(0.45, 'rgb(90 40 110 / 0.18)');
  dusk.addColorStop(1, 'rgb(50 22 90 / 0.62)');
  plain.pen.fillStyle = dusk;
  plain.pen.fillRect(0, 0, 100, 100 * TALL);

  // The same shape less itself a little lower leaves a bright line along everything that faces up.
  const rim = layer();
  rim.pen.drawImage(plain.canvas, 0, 0);
  rim.pen.globalCompositeOperation = 'destination-out';
  rim.pen.drawImage(plain.canvas, 1.5, 7);
  rim.pen.globalCompositeOperation = 'source-in';
  rim.pen.fillStyle = glow;
  rim.pen.fillRect(0, 0, CELL, CELL * TALL);

  const edge = layer();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    edge.pen.drawImage(plain.canvas, Math.cos(angle) * 4, Math.sin(angle) * 4);
  }
  edge.pen.globalCompositeOperation = 'source-in';
  edge.pen.fillStyle = '#2a1440';
  edge.pen.fillRect(0, 0, CELL, CELL * TALL);
  edge.pen.globalCompositeOperation = 'source-over';
  edge.pen.drawImage(plain.canvas, 0, 0);
  edge.pen.globalAlpha = 0.85;
  edge.pen.drawImage(rim.canvas, 0, 0);
  return edge.canvas;
}

const HELD_SIZE = { wide: 160, tall: 192 };

/** What they hold up, each with its own soft light round it. The hand is at the bottom, 24 from the edge. */
const lights = (papers: readonly [string, string]) => drawn(HELD_SIZE.wide * HELD, HELD_SIZE.tall, (pen) => {
  for (let i = 0; i < HELD; i++) {
    pen.setTransform(1, 0, 0, 1, i * HELD_SIZE.wide, 0);
    const ink = papers[i === 1 || i === 3 ? 1 : 0];
    const halo = (y: number, strength: number) => {
      const light = pen.createRadialGradient(80, y, 0, 80, y, 78);
      const { r, g, b } = new Color(ink).convertLinearToSRGB();
      for (const [at, amount] of [[0, 1], [0.45, 0.5], [0.75, 0.13], [1, 0]] as const) {
        light.addColorStop(at, `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${amount * strength})`);
      }
      pen.fillStyle = light;
      pen.fillRect(0, 0, HELD_SIZE.wide, HELD_SIZE.tall);
    };
    const paper = (x: number, y: number, radius: number) => {
      const light = pen.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, '#fffbd0');
      light.addColorStop(0.45, css(mix(ink, '#ffe890', 0.62)));
      light.addColorStop(1, ink);
      return light;
    };
    if (i < 2) {
      halo(98, 0.6);
      pen.fillStyle = paper(80, 128, 84);
      pen.beginPath();
      pen.moveTo(54, 146);
      pen.bezierCurveTo(44, 110, 36, 84, 42, 60);
      pen.bezierCurveTo(48, 40, 112, 40, 118, 60);
      pen.bezierCurveTo(124, 84, 116, 110, 106, 146);
      pen.fill();
      pen.fillStyle = css(mix(ink, '#6a2410', 0.6));
      pen.beginPath();
      pen.ellipse(80, 146, 26, 6, 0, 0, 7);
      pen.fill();
      pen.fillStyle = '#fff6b8';
      round(pen, 80, 143, 11, 6);
    } else if (i === 2) {
      halo(104, 0.55);
      pen.translate(80, 146);
      for (const [count, long, wide, color] of [[7, 52, 13, '#4f9c3c'], [6, 44, 13, '#ff7ab4'], [5, 34, 10, '#ffc0da']] as const) {
        pen.fillStyle = color;
        for (let n = 0; n < count; n++) {
          pen.save();
          pen.rotate((n / (count - 1) - 0.5) * 2.5);
          pen.beginPath();
          pen.moveTo(-wide * 0.5, 0);
          pen.quadraticCurveTo(-wide, -long * 0.6, 0, -long);
          pen.quadraticCurveTo(wide, -long * 0.6, wide * 0.5, 0);
          pen.fill();
          pen.restore();
        }
      }
      pen.fillStyle = '#3f7a34';
      round(pen, 0, 4, 34, 10);
      pen.fillStyle = '#fff4d0';
      pen.fillRect(-4, -62, 8, 40);
      pen.fillStyle = '#ffd45a';
      round(pen, 0, -72, 7, 13);
      pen.fillStyle = '#fffbe0';
      round(pen, 0, -69, 4, 8);
    } else {
      halo(76, 0.55);
      pen.strokeStyle = '#7a4a2a';
      pen.lineWidth = 6;
      pen.beginPath();
      pen.moveTo(80, 176);
      pen.lineTo(80, 118);
      pen.stroke();
      pen.fillStyle = paper(80, 84, 54);
      round(pen, 80, 78, 42, 38);
      pen.strokeStyle = 'rgb(120 30 40 / 0.35)';
      pen.lineWidth = 3;
      for (const rib of [14, 29]) {
        pen.beginPath();
        pen.ellipse(80, 78, rib, 38, 0, 0, 7);
        pen.stroke();
      }
      pen.fillStyle = '#6a2418';
      pen.fillRect(64, 36, 32, 8);
      pen.fillRect(64, 112, 32, 8);
    }
  }
});

/** People at a river festival in the evening, with flowers in their hair and lanterns in their hands. */
export default definePiece({
  label: 'Crowd with lanterns',
  settings: {
    rows: { kind: 'number', label: 'Rows', default: 4, min: 2, max: 5, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    lanterns: { kind: 'number', label: 'How many hold a light', default: 0.9, min: 0, max: 1, step: 0.05 },
    paperOne: { kind: 'color', label: 'First lantern', default: '#ff8a24' },
    paperTwo: { kind: 'color', label: 'Second lantern', default: '#ff5a86' },
    shirtOne: { kind: 'color', label: 'First shirt', default: '#1f9a94' },
    shirtTwo: { kind: 'color', label: 'Second shirt', default: '#d8447e' },
    shirtThree: { kind: 'color', label: 'Third shirt', default: '#e88a2c' },
    shirtFour: { kind: 'color', label: 'Fourth shirt', default: '#6a56c8' },
    edge: { kind: 'color', label: 'Light on their hair', default: '#ffc070' },
    shade: { kind: 'color', label: 'Shade nearest to us', default: '#6a4a8c' },
  },
  build({ arena, settings, quality }) {
    const object = new Group();
    // A camera down among them (showcase.ts) would see nothing but their backs.
    if (arena.camera.height < cfg('arenas.limits.cameraHeight').min) return { object };
    const random = repeatable(67);
    const { size } = settings;
    const shirts = [settings.shirtOne, settings.shirtTwo, settings.shirtThree, settings.shirtFour];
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
      const shade = new Color('#ffffff').lerp(new Color(settings.shade), near * 0.72);
      const z = frontRow + row * 0.55 * size;
      const reach = halfWidthAt(arena, z);
      const tilt = -Math.atan2(arena.camera.height, arena.camera.distance - z);
      // Even the highest hand has to stay under the edge of the pitch when they reach up.
      const y = hidesNothingBelow(z) - ((HAND.y + SPARE + LIFT + HOP) * BIGGEST * big) / Math.cos(tilt) - row * 0.14 * size;
      tilted.makeRotationX(tilt);
      let last = -1;
      for (let x = -reach + random(0, big); x < reach; x += random(0.6, 1.08) * big) {
        const beat = random(0, 6.28);
        let look = Math.floor(random(0, LOOKS));
        if (look === last) look = (look + 3) % LOOKS;
        last = look;
        const holds = look % 2 === 0 && random(0, 1) < settings.lanterns;
        const tall = random(0.82, BIGGEST) * big;
        // Whoever holds a light stands lower, so that it reaches no higher than the hands of the others.
        const low = holds ? ((LIGHT.above - SPARE) * tall) / Math.cos(tilt) : 0;
        const at = new Matrix4().makeTranslation(x, y - low + random(-0.24, 0) * big, z + random(0, 0.1))
          .multiply(tilted).scale(new Vector3().setScalar(tall / size));
        // And is lit by it.
        bodies.push({ at, shade: holds ? shade.clone().lerp(new Color('#ffe0b0'), 0.4) : shade, look, beat });
        if (!holds) continue;
        held.push({
          at: at.clone().multiply(new Matrix4().makeTranslation(HAND.x * size, HAND.y * size, 0.03)).multiply(new Matrix4().makeRotationZ(random(-0.16, 0.16))),
          shade: new Color('#ffffff'), look: Math.floor(random(0, HELD)), beat,
        });
      }
      stands.push(painted(new PlaneGeometry(reach * 2, 8), mix('#1e0f32', settings.shade, 0.08).multiply(shade))
        .translate(0, -4 - 1.5 * big, -0.02).applyMatrix4(tilted).translate(0, y, z));
    }
    const behind = new Mesh(joined(stands), new MeshBasicMaterial({ vertexColors: true }));
    // After the people, so that it is only worked out where it shows between them.
    behind.renderOrder = 1;
    object.add(behind);

    const cheer = { value: 0 };
    const excited = { value: 0 };
    const move = `
      transformed.y += ${size.toFixed(2)} * (0.02 * sin(time * 1.6 + beat)
        + ${HOPPING} * (${LIFT.toFixed(2)} + ${HOP.toFixed(2)} * sin(time * 9.0 + beat)));`;
    const times: { value: number }[] = [];
    const add = (what: readonly Copy[], geometry: PlaneGeometry, material: MeshBasicMaterial, looks: number, extra: string) => {
      geometry.setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(what, ({ beat }) => beat), 1));
      geometry.setAttribute('look', new InstancedBufferAttribute(Float32Array.from(what, ({ look }) => look), 1));
      if (material.map) material.map.anisotropy = 1;
      const mesh = new InstancedMesh(geometry, material, what.length);
      what.forEach(({ at, shade }, i) => {
        mesh.setMatrixAt(i, at);
        mesh.setColorAt(i, shade);
      });
      times.push(moving(material, `vMapUv.x = (vMapUv.x + look) / ${looks.toFixed(1)};${extra}${move}`, { uniforms: { cheer, excited }, attributes: ['beat', 'look'] }));
      object.add(mesh);
    };
    const people = drawn(CELL * LOOKS, CELL * TALL, (pen) => {
      for (let look = 0; look < LOOKS; look++) {
        pen.drawImage(lit(look, shirts[(look * 3 + (look > 3 ? 1 : 0)) % shirts.length] ?? settings.shirtOne, settings.edge), look * CELL, 0);
      }
    });
    add(bodies, new PlaneGeometry(size, size * TALL).translate(0, (size * (1 - TALL)) / 2, 0), new MeshBasicMaterial({ map: people, alphaTest: 0.5 }), LOOKS, '');
    if (held.length) {
      add(held, new PlaneGeometry(LIGHT.wide * size, LIGHT.tall * size).translate(0, (LIGHT.above - LIGHT.tall / 2) * size, 0),
        new MeshBasicMaterial({ map: lights([settings.paperOne, settings.paperTwo]), transparent: true, depthWrite: false }), HELD,
        'transformed.x += position.y * 0.1 * sin(time * 1.4 + beat);');
    }

    let party = 0;
    return {
      object,
      update(seconds) {
        for (const time of times) time.value += seconds;
        party = Math.max(0, party - seconds);
        // Up together, a moment high, and slowly down.
        const wanted = Math.min(1, party / 1.5);
        cheer.value += (wanted - cheer.value) * Math.min(1, seconds * 7);
      },
      onScore: () => void (party = CHEERS),
      onExcited: (how) => void (excited.value = how),
    };
  },
});
