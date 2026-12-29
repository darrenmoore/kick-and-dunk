import { BoxGeometry, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry, Vector3 } from 'three';
import { definePiece } from '../arena/piece.ts';
import { along, sides } from './shared/backdrop.ts';
import { css, drawn, joined, mix, moving, painted } from './shared/build.ts';

type Pen = CanvasRenderingContext2D;

/** Metres. */
const PANEL = 2.05;
const TALL = 0.5;
/** Each painting, in dots. Eight of them, one under the other. */
const PAINTING = { wide: 1024, tall: 250 } as const;
/** A strip of plain white under them, for everything that has one colour. */
const WHITE = 48;
const SHEET = { wide: PAINTING.wide, tall: PAINTING.tall * 8 + WHITE } as const;

const INKS = { pink: '#ff2f86', orange: '#ff7a1a', sun: '#ffcb22', sea: '#0fbfb6', violet: '#7a3ad0', leaf: '#28b45a', sky: '#2f86f0', cream: '#fff6e0', dark: '#2a1a4a' } as const;

/** Paints one board, `w` wide and `h` high. */
type Painting = (pen: Pen, w: number, h: number) => void;

const fill = (pen: Pen, ink: string, draw: () => void) => {
  pen.fillStyle = ink;
  pen.beginPath();
  draw();
  pen.fill();
};

const PAINTINGS: readonly Painting[] = [
  // Waves in three colours.
  (pen, w, h) => {
    pen.fillStyle = INKS.sky;
    pen.fillRect(0, 0, w, h);
    [INKS.cream, INKS.sea, INKS.sun, INKS.pink].forEach((ink, i) => fill(pen, ink, () => {
      pen.moveTo(0, h + 5);
      for (let x = 0; x <= w; x += 8) pen.lineTo(x, 48 + i * 52 + Math.sin((x / w) * Math.PI * 8 + i * 1.6) * 30);
      pen.lineTo(w, h + 5);
    }));
  },
  // Feathers, like a dancer's fan.
  (pen, w, h) => {
    pen.fillStyle = INKS.violet;
    pen.fillRect(0, 0, w, h);
    for (const x of [0.17, 0.5, 0.83]) {
      for (let i = 0; i < 9; i++) {
        pen.save();
        pen.translate(w * x, h + 12);
        pen.rotate((i / 8 - 0.5) * 2.5);
        fill(pen, [INKS.pink, INKS.sun, INKS.orange][i % 3] ?? INKS.pink, () => pen.ellipse(0, -140, 27, 92, 0, 0, 7));
        fill(pen, INKS.cream, () => pen.arc(0, -196, 13, 0, 7));
        fill(pen, INKS.sea, () => pen.arc(0, -196, 7, 0, 7));
        pen.restore();
      }
    }
  },
  // Triangles.
  (pen, w, h) => {
    pen.fillStyle = INKS.sun;
    pen.fillRect(0, 0, w, h);
    const wide = w / 8;
    for (let i = 0; i < 8; i++) {
      fill(pen, [INKS.pink, INKS.sea, INKS.orange, INKS.violet][i % 4] ?? INKS.pink, () => { pen.moveTo(i * wide, h); pen.lineTo((i + 0.5) * wide, 26); pen.lineTo((i + 1) * wide, h); });
      fill(pen, INKS.cream, () => { pen.moveTo((i + 0.28) * wide, h); pen.lineTo((i + 0.5) * wide, h * 0.55); pen.lineTo((i + 0.72) * wide, h); });
      fill(pen, INKS.leaf, () => { pen.moveTo((i + 0.68) * wide, 0); pen.lineTo((i + 1) * wide, h * 0.42); pen.lineTo((i + 1.32) * wide, 0); });
    }
  },
  // Toucans looking at each other.
  (pen, w, h) => {
    pen.fillStyle = INKS.sea;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) fill(pen, i % 2 ? '#37d6a2' : '#0aa39c', () => pen.ellipse((i / 8) * w, h + 6, 40, 120, (i % 3 - 1) * 0.5, 0, 7));
    for (const way of [1, -1]) {
      pen.save();
      pen.translate(w / 2 - way * 205, 0);
      pen.scale(way, 1);
      fill(pen, INKS.dark, () => pen.ellipse(-26, 168, 64, 104, 0.35, 0, 7));
      fill(pen, INKS.cream, () => pen.ellipse(8, 122, 40, 50, 0.2, 0, 7));
      fill(pen, INKS.orange, () => { pen.moveTo(24, 66); pen.bezierCurveTo(120, 30, 184, 84, 178, 146); pen.bezierCurveTo(150, 112, 92, 118, 30, 130); });
      fill(pen, INKS.sun, () => { pen.moveTo(26, 72); pen.bezierCurveTo(100, 44, 150, 76, 166, 112); pen.bezierCurveTo(120, 84, 70, 92, 28, 100); });
      fill(pen, INKS.dark, () => { pen.moveTo(160, 82); pen.quadraticCurveTo(188, 106, 178, 146); pen.quadraticCurveTo(170, 126, 154, 120); });
      fill(pen, INKS.sky, () => pen.arc(4, 92, 20, 0, 7));
      fill(pen, INKS.dark, () => pen.arc(6, 92, 11, 0, 7));
      fill(pen, '#ffffff', () => pen.arc(10, 88, 4, 0, 7));
      pen.restore();
    }
  },
  // A sun coming up.
  (pen, w, h) => {
    pen.fillStyle = INKS.pink;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) fill(pen, i % 2 ? INKS.orange : INKS.sun, () => { pen.moveTo(w / 2, h); pen.arc(w / 2, h, w * 0.7, Math.PI * (1 + i / 26), Math.PI * (1 + (i + 1) / 26)); });
    for (const [r, ink] of [[152, INKS.cream], [130, INKS.pink], [98, INKS.sun]] as const) fill(pen, ink, () => pen.arc(w / 2, h, r, 0, 7));
  },
  // Big leaves.
  (pen, w, h) => {
    pen.fillStyle = INKS.leaf;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) {
      pen.save();
      pen.translate((i + 0.5) * (w / 7), i % 2 ? h * 0.12 : h * 0.9);
      pen.rotate(i % 2 ? Math.PI + 0.25 : -0.25);
      fill(pen, ['#0f7f4c', '#8fdc4a', '#0fa58a'][i % 3] ?? '#0f7f4c', () => { pen.moveTo(0, 40); pen.bezierCurveTo(-118, 0, -84, -132, 0, -178); pen.bezierCurveTo(84, -132, 118, 0, 0, 40); });
      pen.strokeStyle = INKS.cream;
      pen.lineWidth = 6;
      pen.beginPath();
      pen.moveTo(0, 40);
      pen.lineTo(0, -150);
      for (const y of [-104, -60, -16]) { pen.moveTo(-52, y - 26); pen.lineTo(0, y); pen.lineTo(52, y - 26); }
      pen.stroke();
      pen.restore();
    }
    for (const x of [0.27, 0.73]) for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      fill(pen, i < 5 ? INKS.pink : INKS.sun, () => pen.arc(w * x + (i < 5 ? Math.cos(angle * 1.2) * 28 : 0), h / 2 + (i < 5 ? Math.sin(angle * 1.2) * 28 : 0), i < 5 ? 24 : 15, 0, 7));
    }
  },
  // Drums in a row.
  (pen, w, h) => {
    pen.fillStyle = INKS.orange;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) fill(pen, INKS.sun, () => pen.arc((i / 11) * w, (i % 2) * h, 46, 0, 7));
    for (let i = 0; i < 5; i++) {
      const x = (i + 0.5) * (w / 5);
      const ink = [INKS.sky, INKS.pink, INKS.leaf][i % 3] ?? INKS.sky;
      fill(pen, ink, () => pen.rect(x - 66, 84, 132, 122));
      fill(pen, ink, () => pen.ellipse(x, 206, 66, 22, 0, 0, 7));
      pen.strokeStyle = INKS.cream;
      pen.lineWidth = 9;
      pen.beginPath();
      for (let n = 0; n <= 6; n++) pen.lineTo(x - 66 + n * 22, n % 2 ? 196 : 108);
      pen.stroke();
      fill(pen, INKS.dark, () => pen.ellipse(x, 84, 72, 28, 0, 0, 7));
      fill(pen, INKS.cream, () => pen.ellipse(x, 80, 64, 22, 0, 0, 7));
    }
  },
  // Rounds in rounds.
  (pen, w, h) => {
    pen.fillStyle = INKS.sky;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * (w / 6);
      [i % 2 ? INKS.sun : INKS.pink, INKS.cream, i % 2 ? INKS.leaf : INKS.violet, INKS.sun].forEach((ink, n) => fill(pen, ink, () => pen.arc(x, h / 2, 80 - n * 20, 0, 7)));
    }
  },
];

/** Where in the sheet the painting with this number is. */
const cell = (n: number) => ({ top: 1 - (n * PAINTING.tall) / SHEET.tall, bottom: 1 - ((n + 1) * PAINTING.tall) / SHEET.tall });

/** One plain colour, taken from the white strip, so that posts and paintings are one draw. */
function plain(part: BufferGeometry, ink: Color | string): BufferGeometry {
  const done = painted(part, ink);
  done.setAttribute('uv', new Float32BufferAttribute(Array.from({ length: done.getAttribute('position').count }, () => [0.5, WHITE / 2 / SHEET.tall]).flat(), 2));
  return done.deleteAttribute('normal');
}

/** A paper windmill of four folded corners, 1 metre across, facing us. */
function windmill(): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const put = (ink: Color, ...corners: [number, number, number][]) => corners.forEach((corner) => {
    position.push(...corner);
    color.push(ink.r, ink.g, ink.b);
  });
  const white = new Color('#ffffff');
  const pale = new Color('#ffffff').multiplyScalar(0.72);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const at = (r: number, turn: number, z: number): [number, number, number] => [Math.cos(a + turn) * r, Math.sin(a + turn) * r, z];
    put(white, at(0, 0, 0.05), at(0.5, 0, 0), at(0.42, 0.62, 0.06));
    put(pale, at(0, 0, 0.05), at(0.42, 0.62, 0.06), at(0.2, 0.98, 0.09));
  }
  const paper = joined([painted(new CylinderGeometry(0.06, 0.06, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0, 0.11), '#fff6b0').deleteAttribute('uv').deleteAttribute('normal')]);
  const at = [...Array.from(paper.getAttribute('position').array), ...position];
  const inks = [...Array.from(paper.getAttribute('color').array), ...color];
  paper.setAttribute('position', new Float32BufferAttribute(at, 3));
  paper.setAttribute('color', new Float32BufferAttribute(inks, 3));
  return paper;
}

/** Low boards that children have painted for carnival, with paper windmills on the posts. They whirl when somebody scores. */
export default definePiece({
  label: 'Carnival boards',
  settings: {
    height: { kind: 'number', label: 'Height', default: TALL, min: 0.3, max: 1.2, step: 0.05 },
    poles: { kind: 'number', label: 'Height of the windmills', default: 1.12, min: 0.6, max: 3, step: 0.02 },
    windmill: { kind: 'number', label: 'Size of the windmills', default: 0.5, min: 0, max: 1.5, step: 0.05 },
    post: { kind: 'color', label: 'Posts', default: '#fff3dc' },
    stripe: { kind: 'color', label: 'Stripes on the posts', default: '#ff4f86' },
    rail: { kind: 'color', label: 'Rail', default: '#ffd23e' },
  },
  build({ arena, settings }) {
    const { height, poles } = settings;
    const map = drawn(SHEET.wide, SHEET.tall, (pen) => {
      PAINTINGS.forEach((paint, i) => {
        pen.save();
        pen.translate(0, i * PAINTING.tall);
        pen.beginPath();
        pen.rect(0, 0, PAINTING.wide, PAINTING.tall);
        pen.clip();
        paint(pen, PAINTING.wide, PAINTING.tall);
        // The low sun warms the top, and the foot of a board is in its own shade.
        const light = pen.createLinearGradient(0, 0, 0, PAINTING.tall);
        light.addColorStop(0, 'rgb(255 244 190 / 0.2)');
        light.addColorStop(0.5, 'rgb(255 255 255 / 0)');
        light.addColorStop(1, 'rgb(60 20 90 / 0.3)');
        pen.fillStyle = light;
        pen.fillRect(0, 0, PAINTING.wide, PAINTING.tall);
        pen.restore();
      });
      pen.fillStyle = '#ffffff';
      pen.fillRect(0, SHEET.tall - WHITE, SHEET.wide, WHITE);
    });
    const parts: BufferGeometry[] = [];
    const hubs: { at: Vector3; turn: number }[] = [];
    let painting = 0;
    for (const side of sides(arena)) {
      const count = Math.max(1, Math.round(side.length / PANEL));
      const wide = side.length / count;
      const put = (part: BufferGeometry) => parts.push(along(part, side));
      for (let i = 0; i <= count; i++) {
        const x = (i / count - 0.5) * side.length;
        const rings = 5;
        for (let n = 0; n < rings; n++) {
          put(plain(new CylinderGeometry(0.032, 0.036, poles / rings, 5, 1, true).translate(x, ((n + 0.5) * poles) / rings, 0.07), n % 2 ? settings.stripe : settings.post));
        }
        put(plain(new SphereGeometry(0.05, 6, 5).translate(x, poles + 0.02, 0.07), settings.rail));
        // The corner posts belong to both sides.
        if (side.name === 'far' || (i > 0 && i < count)) {
          hubs.push({ at: new Vector3(x, poles, 0.12).applyAxisAngle(new Vector3(0, 1, 0), side.turn).add(new Vector3(side.x, 0, side.z)), turn: side.turn * 0.55 });
        }
        if (i === count) continue;
        const board = painted(new BoxGeometry(wide - 0.07, height, 0.05).translate(x + wide / 2, height / 2 + 0.03, 0), '#ffffff').deleteAttribute('normal');
        const { top, bottom } = cell(painting++ % PAINTINGS.length);
        const uv = board.getAttribute('uv');
        for (let n = 0; n < uv.count; n++) uv.setY(n, bottom + (top - bottom) * uv.getY(n));
        put(board);
        put(plain(new BoxGeometry(wide, 0.05, 0.1).translate(x + wide / 2, height + 0.045, 0), settings.rail));
        put(plain(new BoxGeometry(wide, 0.018, 0.12).translate(x + wide / 2, height + 0.012, 0), mix(settings.rail, INKS.dark, 0.45)));
      }
    }
    const object = new Group().add(new Mesh(joined(parts), new MeshBasicMaterial({ map, vertexColors: true })));
    if (!settings.windmill) return { object };

    const material = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
    const turned = { value: 0 };
    moving(material, `
      float angle = turned * (0.8 + 0.25 * sin(beat * 7.0)) + beat;
      transformed.xy = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * transformed.xy;`, { uniforms: { turned }, attributes: ['beat'] });
    const geometry = windmill();
    geometry.setAttribute('beat', new InstancedBufferAttribute(Float32Array.from(hubs, (_, i) => i * 1.3), 1));
    const mills = new InstancedMesh(geometry, material, hubs.length);
    const papers = [INKS.pink, INKS.sun, INKS.sea, INKS.orange, INKS.violet, INKS.leaf];
    hubs.forEach(({ at, turn }, i) => {
      // Leaning back a little, to face the camera above.
      mills.setMatrixAt(i, new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeRotationX(-0.3)).scale(new Vector3().setScalar(settings.windmill)).setPosition(at));
      mills.setColorAt(i, new Color(css(mix(papers[i % papers.length] ?? INKS.pink, '#ffffff', 0.1))));
    });
    object.add(mills);
    let rush = 0;
    return {
      object,
      update(seconds) {
        rush = Math.max(0, rush - seconds / 4);
        turned.value += seconds * (0.9 + 9 * Math.min(1, rush * 1.6));
      },
      onScore: () => void (rush = 1),
    };
  },
});
