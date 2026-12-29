import {
  type BufferGeometry, Color, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3,
} from 'three';
import { cfg } from '../../content/config.ts';
import { definePiece } from '../arena/piece.ts';
import { bottomOfPicture, halfWidthAt, sightLine } from './shared/backdrop.ts';
import { css, drawn, joined, mix, moving, painted, repeatable } from './shared/build.ts';
import { HOPPING } from './shared/excited.ts';

type Pen = CanvasRenderingContext2D;

const CELL = 256;
/** A person's picture is this much higher than it is wide, so that a shirt goes on down behind the row in front. */
const TALL = 2.2;
const LOOKS = 8;
/** Two foam hands, a pompom, popcorn, a telephone with its light on, and a star on a stick. */
const HELD = 6;
const BIGGEST = 1.1;
/** How far everybody jumps at a goal. */
const JUMP = 0.17;
const CHEERS = 4.5;
/** Where a raised hand is in the picture of a person, as parts of its width and height from the middle. */
const HAND = { x: 0.33, y: 0.36 };
/** What they hold is this big, and reaches this far above the hand. */
const THING = { wide: 0.56, tall: 0.62, above: 0.42 };
/** Room above a hand that holds nothing. */
const SPARE = 0.1;

const round = (pen: Pen, x: number, y: number, rx: number, ry = rx) => {
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  pen.fill();
};
function star(pen: Pen, x: number, y: number, radius: number) {
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const out = i % 2 ? radius * 0.46 : radius;
    pen.lineTo(x + Math.sin((i / 5) * Math.PI) * out, y - Math.cos((i / 5) * Math.PI) * out);
  }
  pen.closePath();
  pen.fill();
}

/** Someone from behind, head and shoulders, in a box 100 wide and 220 high. Even looks have a hand up. */
function person(pen: Pen, look: number, shirt: string) {
  const skin = ['#f2c39a', '#8a5638', '#d99a68', '#6b412d', '#f6d0ae', '#c98a5a', '#a8683f', '#e6b083'][look] ?? '#d99a68';
  const hair = ['#5a3324', '#2a1c2c', '#2c1a24', '#e0a64a', '#a84a2c', '#2a1c2c', '#1f1620', '#6b3a2c'][look] ?? '#2a1c2c';
  const light = css(mix(shirt, '#ffffff', 0.72));
  const deep = css(mix(shirt, '#12205a', 0.45));
  if (look % 2 === 0) {
    pen.lineCap = pen.lineJoin = 'round';
    pen.lineWidth = 16;
    pen.strokeStyle = shirt;
    pen.beginPath();
    pen.moveTo(76, 88);
    pen.lineTo(86, 60);
    pen.stroke();
    pen.lineWidth = 8.5;
    pen.strokeStyle = skin;
    pen.beginPath();
    pen.moveTo(86.5, 55);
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
  const hood = () => {
    pen.fillStyle = deep;
    round(pen, 50, 70, 25, 14);
    pen.fillStyle = shirt;
    round(pen, 50, 67, 19, 9);
  };
  /** A number on the back, as on a basketball vest. */
  const number = (text: string) => {
    pen.fillStyle = light;
    pen.font = '900 40px Arial, sans-serif';
    pen.textAlign = 'center';
    pen.fillText(text, 50, 116);
    pen.strokeStyle = light;
    pen.lineWidth = 4;
    pen.lineCap = 'butt';
    pen.beginPath();
    pen.moveTo(30, 67);
    pen.quadraticCurveTo(50, 80, 70, 67);
    pen.stroke();
  };
  if (look === 0 || look === 6) number(look ? '23' : '7');
  if (look === 3 || look === 5) hood();
  if (look === 7) {
    // A jacket with pale sleeves and a star.
    pen.fillStyle = '#f4e4c8';
    pen.beginPath();
    pen.moveTo(8, 221);
    pen.lineTo(9, 110);
    pen.bezierCurveTo(9, 86, 14, 76, 24, 71);
    pen.lineTo(25, 221);
    pen.moveTo(92, 221);
    pen.lineTo(91, 110);
    pen.bezierCurveTo(91, 86, 86, 76, 76, 71);
    pen.lineTo(75, 221);
    pen.fill();
    pen.fillStyle = light;
    star(pen, 50, 100, 17);
  }
  if (look === 2) {
    pen.fillStyle = light;
    for (const y of [84, 104, 124, 144]) pen.fillRect(9, y, 82, 8);
  }
  pen.fillStyle = skin;
  pen.fillRect(43, 54, 14, 14);
  round(pen, 31, 44, 4, 6);
  round(pen, 69, 44, 4, 6);
  pen.fillStyle = hair;
  round(pen, 50, 39, 19, 20);
  const cap = (ink: string) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.arc(50, 34, 21.5, Math.PI, 0);
    pen.lineTo(71.5, 40);
    pen.lineTo(28.5, 40);
    pen.fill();
    pen.fillStyle = css(mix(ink, '#ffffff', 0.5));
    round(pen, 50, 13, 3.2);
    pen.strokeStyle = css(mix(ink, '#101c50', 0.3));
    pen.lineWidth = 1.8;
    for (const bend of [-13, 0, 13]) {
      pen.beginPath();
      pen.moveTo(50, 13);
      pen.quadraticCurveTo(50 + bend, 22, 50 + bend * 1.15, 40);
      pen.stroke();
    }
  };
  const extras: readonly (() => void)[] = [
    // A cap the right way round, with the gap at the back.
    () => {
      cap('#2f6fe0');
      pen.fillStyle = hair;
      pen.beginPath();
      pen.arc(50, 41, 8.5, Math.PI, 0);
      pen.fill();
    },
    () => {
      // Long curls and headphones.
      for (const [x, y] of [[33, 40], [67, 40], [30, 54], [70, 54], [35, 68], [65, 68], [50, 72], [42, 60], [58, 60], [50, 46]] as const) round(pen, x, y, 11);
      pen.strokeStyle = '#ffcf3a';
      pen.lineWidth = 5;
      pen.beginPath();
      pen.arc(50, 37, 23, Math.PI, 0);
      pen.stroke();
      pen.fillStyle = '#ffcf3a';
      round(pen, 27, 42, 6, 9);
      round(pen, 73, 42, 6, 9);
    },
    () => { for (let i = 0; i < 11; i++) round(pen, 50 + Math.cos((i / 11) * 6.28) * 17, 33 + Math.sin((i / 11) * 6.28) * 15, 11.5); round(pen, 50, 33, 20); },
    () => { cap('#ff5a4a'); pen.fillStyle = hair; round(pen, 50, 44, 7, 6); round(pen, 50, 62, 8.5, 21); },
    () => {
      // A woolly hat.
      pen.fillStyle = '#3fc0a8';
      round(pen, 50, 32, 21.5, 20);
      pen.fillStyle = '#f6fbff';
      pen.fillRect(28, 34, 44, 10);
      round(pen, 50, 10, 8);
    },
    () => {
      // A headscarf.
      pen.fillStyle = '#ffb84a';
      round(pen, 50, 38, 22, 24);
      pen.beginPath();
      pen.moveTo(29, 44);
      pen.quadraticCurveTo(26, 74, 18, 84);
      pen.quadraticCurveTo(50, 98, 82, 84);
      pen.quadraticCurveTo(74, 74, 71, 44);
      pen.fill();
      pen.strokeStyle = '#e8902a';
      pen.lineWidth = 2.5;
      for (const bend of [-10, 4, 16]) {
        pen.beginPath();
        pen.moveTo(50 + bend, 60);
        pen.quadraticCurveTo(50 + bend * 1.3, 74, 50 + bend * 2, 88);
        pen.stroke();
      }
    },
    () => {
      for (const way of [-1, 1]) {
        for (let i = 0; i < 5; i++) round(pen, 50 + way * (21 + i * 1.6), 32 + i * 10, 7.5 - i * 0.6);
        pen.fillStyle = '#ff5f9a';
        round(pen, 50 + way * 20, 27, 6);
        round(pen, 50 + way * 28, 78, 4.5);
        pen.fillStyle = hair;
      }
    },
    () => { round(pen, 50, 32, 20, 16); pen.fillStyle = css(mix(hair, '#ffd0a0', 0.25)); round(pen, 43, 26, 8, 6); },
  ];
  extras[look]?.();
}

/** One of them in the evening: light from the court along the top, and blue dusk further down. */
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
  dusk.addColorStop(0, 'rgb(255 214 150 / 0.1)');
  dusk.addColorStop(0.45, 'rgb(40 60 150 / 0.12)');
  dusk.addColorStop(1, 'rgb(16 30 100 / 0.55)');
  plain.pen.fillStyle = dusk;
  plain.pen.fillRect(0, 0, 100, 100 * TALL);
  // The same shape less itself a little lower leaves a bright line along everything that faces up.
  const rim = layer();
  rim.pen.drawImage(plain.canvas, 0, 0);
  rim.pen.globalCompositeOperation = 'destination-out';
  rim.pen.drawImage(plain.canvas, -1.5, 7);
  rim.pen.globalCompositeOperation = 'source-in';
  rim.pen.fillStyle = glow;
  rim.pen.fillRect(0, 0, CELL, CELL * TALL);
  const edge = layer();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    edge.pen.drawImage(plain.canvas, Math.cos(angle) * 4, Math.sin(angle) * 4);
  }
  edge.pen.globalCompositeOperation = 'source-in';
  edge.pen.fillStyle = '#101a48';
  edge.pen.fillRect(0, 0, CELL, CELL * TALL);
  edge.pen.globalCompositeOperation = 'source-over';
  edge.pen.drawImage(plain.canvas, 0, 0);
  edge.pen.globalAlpha = 0.8;
  edge.pen.drawImage(rim.canvas, 0, 0);
  return edge.canvas;
}

const HELD_SIZE = { wide: 160, tall: 178 };

/** What they hold up. The hand is at the bottom, 20 from the edge. */
const things = (teams: readonly [string, string]) => drawn(HELD_SIZE.wide * HELD, HELD_SIZE.tall, (pen) => {
  const line = '#101a48';
  const outlined = (ink: string | CanvasGradient, path: () => void, thick = 7) => {
    pen.beginPath();
    path();
    pen.lineWidth = thick;
    pen.lineJoin = pen.lineCap = 'round';
    pen.strokeStyle = line;
    pen.stroke();
    pen.fillStyle = ink;
    pen.fill();
  };
  const random = repeatable(5);
  const at = (i: number) => pen.setTransform(1, 0, 0, 1, i * HELD_SIZE.wide + 80, 0);
  teams.forEach((ink, i) => {
    // A foam hand with one finger up.
    at(i);
    outlined(ink, () => {
      pen.moveTo(-30, 166);
      pen.lineTo(-34, 104);
      pen.quadraticCurveTo(-60, 100, -56, 78);
      pen.quadraticCurveTo(-48, 62, -20, 78);
      pen.lineTo(-20, 26);
      pen.bezierCurveTo(-18, 6, 14, 6, 16, 26);
      pen.lineTo(16, 70);
      pen.bezierCurveTo(46, 62, 52, 84, 44, 104);
      pen.quadraticCurveTo(46, 122, 34, 130);
      pen.lineTo(30, 166);
      pen.closePath();
    });
    pen.fillStyle = 'rgb(255 255 255 / 0.32)';
    round(pen, -8, 34, 5, 16);
    pen.fillStyle = '#ffffff';
    star(pen, 0, 116, 23);
  });
  at(2);
  for (let i = 0; i < 90; i++) {
    const [angle, out] = [random(0, 6.28), Math.sqrt(random(0, 1)) * 58];
    pen.strokeStyle = i < 25 ? line : ['#ffd23e', '#ffe88a', '#ffb01e', '#fff6d0'][i % 4] ?? '#ffd23e';
    pen.lineWidth = i < 25 ? 13 : 7;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(0, 84);
    pen.lineTo(Math.cos(angle) * (i < 25 ? 58 : out + 10), 84 + Math.sin(angle) * (i < 25 ? 58 : out + 10));
    pen.stroke();
  }
  outlined('#ffffff', () => pen.rect(-6, 132, 12, 36), 5);
  at(3);
  // Popcorn in a striped box.
  for (let i = 0; i < 16; i++) {
    const [x, y] = [random(-34, 34), random(42, 74)];
    outlined(i % 3 ? '#fff3c0' : '#ffe08a', () => pen.arc(x, y, 13, 0, 7), 5);
  }
  outlined('#ffffff', () => { pen.moveTo(-44, 72); pen.lineTo(44, 72); pen.lineTo(32, 162); pen.lineTo(-32, 162); pen.closePath(); });
  pen.fillStyle = '#ff4f4a';
  for (const [a, b] of [[-44, -32], [-9, -6.5], [26, 19]] as const) {
    pen.beginPath();
    pen.moveTo(a, 72);
    pen.lineTo(a + 18, 72);
    pen.lineTo(b + 13, 162);
    pen.lineTo(b, 162);
    pen.fill();
  }
  at(4);
  // The light of a telephone, held up as at a concert.
  const shine = pen.createRadialGradient(0, 60, 0, 0, 60, 78);
  for (const [stop, strength] of [[0, 0.85], [0.3, 0.32], [0.65, 0.09], [1, 0]] as const) shine.addColorStop(stop, `rgb(214 238 255 / ${strength})`);
  pen.fillStyle = shine;
  pen.fillRect(-80, 0, 160, HELD_SIZE.tall);
  outlined('#2c3f7e', () => pen.roundRect(-25, 44, 50, 106, 10));
  pen.fillStyle = '#ffffff';
  round(pen, 0, 62, 12);
  at(5);
  outlined('#e8c08a', () => pen.rect(-4, 100, 8, 66), 5);
  outlined(teams[0], () => pen.arc(0, 66, 50, 0, 7));
  pen.fillStyle = '#ffe26a';
  star(pen, 0, 69, 40);
});

/** People who came up to the roof to watch, in caps and hoods, with foam hands, popcorn and pompoms. */
export default definePiece({
  label: 'Crowd on the roof',
  settings: {
    rows: { kind: 'number', label: 'Rows', default: 4, min: 2, max: 5, step: 1 },
    size: { kind: 'number', label: 'Size', default: 1, min: 0.5, max: 2, step: 0.05 },
    things: { kind: 'number', label: 'How many hold something', default: 0.85, min: 0, max: 1, step: 0.05 },
    handOne: { kind: 'color', label: 'First foam hand', default: '#2f8bff' },
    handTwo: { kind: 'color', label: 'Second foam hand', default: '#ff4a5e' },
    shirtOne: { kind: 'color', label: 'First shirt', default: '#ff8a3a' },
    shirtTwo: { kind: 'color', label: 'Second shirt', default: '#2f74e8' },
    shirtThree: { kind: 'color', label: 'Third shirt', default: '#f0f4ff' },
    shirtFour: { kind: 'color', label: 'Fourth shirt', default: '#e8425a' },
    shirtFive: { kind: 'color', label: 'Fifth shirt', default: '#2fb89a' },
    edge: { kind: 'color', label: 'Light on their hair', default: '#ffd49a' },
    shade: { kind: 'color', label: 'Shade nearest to us', default: '#4a62b0' },
  },
  build({ arena, settings }) {
    const object = new Group();
    // A camera down among them (showcase.ts) would see nothing but their backs.
    if (arena.camera.height < cfg('arenas.limits.cameraHeight').min) return { object };
    const random = repeatable(53);
    const { size } = settings;
    const shirts = [settings.shirtOne, settings.shirtTwo, settings.shirtThree, settings.shirtFour, settings.shirtFive];
    const { rows } = settings;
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
      // Even the highest hand has to stay under the edge of the pitch when they jump.
      const y = hidesNothingBelow(z) - ((HAND.y + SPARE + JUMP) * BIGGEST * big) / Math.cos(tilt) - row * 0.14 * size;
      tilted.makeRotationX(tilt);
      let last = Math.floor(random(0, LOOKS));
      for (let x = -reach + random(0, big); x < reach; x += random(0.6, 1.08) * big) {
        const beat = random(0, 6.28);
        // Everybody in turn, so that no two alike stand together, and now and then somebody is passed over.
        last = (last + (random(0, 1) < 0.25 ? 6 : 3)) % LOOKS;
        const look = last;
        const holds = look % 2 === 0 && random(0, 1) < settings.things;
        const tall = random(0.82, BIGGEST) * big;
        // Whoever holds something stands lower, so that it reaches no higher than the hands of the others.
        const low = holds ? ((THING.above - SPARE) * tall) / Math.cos(tilt) : 0;
        const at = new Matrix4().makeTranslation(x, y - low + random(-0.24, 0) * big, z + random(0, 0.1))
          .multiply(tilted).scale(new Vector3().setScalar(tall / size));
        bodies.push({ at, shade, look, beat });
        if (!holds) continue;
        held.push({
          at: at.clone().multiply(new Matrix4().makeTranslation(HAND.x * size, HAND.y * size, 0.03)).multiply(new Matrix4().makeRotationZ(random(-0.2, 0.2))),
          shade: shade.clone().lerp(new Color('#ffffff'), 0.5), look: Math.floor(random(0, HELD)), beat,
        });
      }
      stands.push(painted(new PlaneGeometry(reach * 2, 8), mix('#0e1740', settings.shade, 0.08).multiply(shade))
        .translate(0, -4 - 1.5 * big, -0.02).applyMatrix4(tilted).translate(0, y, z));
    }
    const behind = new Mesh(joined(stands), new MeshBasicMaterial({ vertexColors: true }));
    // After the people, so that it is only worked out where it shows between them.
    behind.renderOrder = 1;
    object.add(behind);

    const cheer = { value: 0 };
    const excited = { value: 0 };
    const move = `
      transformed.y += ${size.toFixed(2)} * (0.02 * sin(time * 1.9 + beat) + ${HOPPING} * ${JUMP.toFixed(2)} * abs(sin(time * 4.6 + beat)));`;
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
      for (let look = 0; look < LOOKS; look++) pen.drawImage(lit(look, shirts[(look * 3) % shirts.length] ?? settings.shirtOne, settings.edge), look * CELL, 0);
    });
    add(bodies, new PlaneGeometry(size, size * TALL).translate(0, (size * (1 - TALL)) / 2, 0), new MeshBasicMaterial({ map: people, alphaTest: 0.5 }), LOOKS, '');
    if (held.length) {
      add(held, new PlaneGeometry(THING.wide * size, THING.tall * size).translate(0, (THING.above - THING.tall / 2) * size, 0),
        new MeshBasicMaterial({ map: things([settings.handOne, settings.handTwo]), transparent: true, depthWrite: false }), HELD,
        `transformed.x += (position.y + 0.1) * (0.12 + 0.35 * cheer) * sin(time * (1.6 + 5.0 * step(0.5, cheer)) + beat);`);
    }

    let party = 0;
    return {
      object,
      update(seconds) {
        for (const time of times) time.value += seconds;
        party = Math.max(0, party - seconds);
        cheer.value += (Math.min(1, party / 1.5) - cheer.value) * Math.min(1, seconds * 7);
      },
      onScore: () => void (party = CHEERS),
      onExcited: (how) => void (excited.value = how),
    };
  },
});
