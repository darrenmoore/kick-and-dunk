import { Color } from 'three';
import { css } from './build.ts';

type Pen = CanvasRenderingContext2D;
type Line = readonly (readonly [x: number, y: number])[];

export interface Inks { main: string; second: string; line: string }

export interface Picture {
  label: string;
  /** Pictures are 100 high and this wide, drawn round 0,0 with y down. */
  width: number;
  paint(pen: Pen, inks: Inks): void;
}

const shade = (color: string, amount: number) => css(new Color(color).multiplyScalar(amount));

function trace(pen: Pen, points: Line, closed = false) {
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x, y);
  if (closed) pen.closePath();
}

const fivePoints = (radius: number, turn: number): Line =>
  Array.from({ length: 5 }, (_, i) => {
    const angle = turn + (i * Math.PI * 2) / 5;
    return [Math.sin(angle) * radius, -Math.cos(angle) * radius];
  });

function football(pen: Pen, radius: number, light: string, dark: string) {
  pen.save();
  pen.beginPath();
  pen.arc(0, 0, radius, 0, Math.PI * 2);
  pen.fillStyle = light;
  pen.fill();
  pen.save();
  pen.clip();
  pen.fillStyle = pen.strokeStyle = dark;
  pen.lineWidth = radius * 0.06;
  pen.rotate(0.15);
  trace(pen, fivePoints(radius * 0.36, 0), true);
  pen.fill();
  const inner = fivePoints(radius * 0.36, 0);
  const middle = fivePoints(radius * 0.72, 0);
  const between = fivePoints(radius * 0.76, Math.PI / 5);
  const outer = fivePoints(radius * 1.08, 0);
  middle.forEach((point, i) => {
    trace(pen, [inner[i] ?? point, point]);
    pen.stroke();
    const before = between[(i + 4) % 5] ?? point;
    const after = between[i] ?? point;
    trace(pen, [before, point, after]);
    pen.stroke();
    const [x, y] = outer[i] ?? point;
    pen.beginPath();
    pen.arc(x, y, radius * 0.34, 0, Math.PI * 2);
    pen.fill();
  });
  pen.restore();
  pen.beginPath();
  pen.arc(0, 0, radius, 0, Math.PI * 2);
  pen.lineWidth = radius * 0.1;
  pen.strokeStyle = dark;
  pen.stroke();
  pen.restore();
}

function basketball(pen: Pen, radius: number, skin: string, dark: string) {
  pen.save();
  pen.rotate(-0.35);
  pen.lineWidth = radius * 0.09;
  pen.strokeStyle = dark;
  pen.beginPath();
  pen.arc(0, 0, radius, 0, Math.PI * 2);
  pen.fillStyle = skin;
  pen.fill();
  pen.stroke();
  pen.clip();
  trace(pen, [[-radius, 0], [radius, 0]]);
  pen.stroke();
  trace(pen, [[0, -radius], [0, radius]]);
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.arc(side * radius * 1.35, 0, radius * 0.95, 0, Math.PI * 2);
    pen.stroke();
  }
  pen.restore();
}

// Letters as thick lines in a box 1 wide and 1 high. Drawn rather than typed, so they look the same on every computer.
const LETTERS: Readonly<Record<string, { width: number; lines: readonly Line[] }>> = {
  K: { width: 0.86, lines: [[[0.16, 0], [0.16, 1]], [[0.86, 0], [0.26, 0.52], [0.9, 1]]] },
  I: { width: 0.34, lines: [[[0.17, 0], [0.17, 1]]] },
  C: { width: 0.8, lines: [[[0.86, 0.13], [0.36, 0.13], [0.16, 0.32], [0.16, 0.7], [0.34, 0.87], [0.84, 0.87]]] },
  D: { width: 0.86, lines: [[[0.16, 0.13], [0.55, 0.13], [0.76, 0.34], [0.76, 0.66], [0.55, 0.87], [0.16, 0.87], [0.16, 0]]] },
  U: { width: 0.86, lines: [[[0.16, 0], [0.16, 0.7], [0.32, 0.87], [0.58, 0.87], [0.74, 0.7], [0.74, 0]]] },
  N: { width: 0.92, lines: [[[0.16, 1], [0.16, 0.14], [0.78, 0.86], [0.78, 0]]] },
  '&': {
    width: 0.86,
    lines: [[[0.88, 1], [0.24, 0.32], [0.28, 0.12], [0.5, 0.08], [0.62, 0.24], [0.16, 0.62], [0.16, 0.84], [0.4, 0.92], [0.84, 0.58]]],
  },
};

/** A word that leans forward and climbs, with its first and last letters larger. */
function word(pen: Pen, text: string, x: number, y: number, height: number, fill: string, line: string) {
  pen.save();
  pen.translate(x, y);
  pen.transform(1, -0.13, -0.24, 1, 0, 0);
  pen.lineJoin = 'miter';
  pen.miterLimit = 3;
  const layers = [[0.5, line, 0.06], [0.24, fill, 0]] as const;
  for (const [thick, ink, drop] of layers) {
    let along = 0;
    [...text].forEach((letter, i) => {
      const shape = LETTERS[letter];
      if (!shape) return;
      const tall = height * (text.length > 1 && (i === 0 || i === text.length - 1) ? 1.18 : 1);
      pen.save();
      pen.translate(along, (height - tall) / 2);
      pen.scale(tall * 0.92, tall);
      pen.lineWidth = thick;
      pen.strokeStyle = ink;
      for (const shift of drop ? [0, drop, drop * 2] : [0]) {
        for (const points of shape.lines) {
          trace(pen, points.map(([px, py]) => [px, py + shift] as const));
          pen.stroke();
        }
      }
      pen.restore();
      along += (shape.width + 0.13) * tall * 0.92;
    });
  }
  pen.restore();
}

function fade(pen: Pen, color: string, from: number, to: number): CanvasGradient {
  const gradient = pen.createLinearGradient(0, from, 0, to);
  gradient.addColorStop(0, css(new Color(color).lerp(new Color('#ffffff'), 0.25)));
  gradient.addColorStop(1, shade(color, 0.75));
  return gradient;
}

const CROWN: Line = [[-46, -18], [-34, 34], [34, 34], [46, -18], [20, 6], [0, -40], [-20, 6]];
const BOLT: Line = [[22, -48], [-26, 6], [-4, 6], [-20, 48], [28, -10], [6, -10]];

/** Things to paint on fences, walls and banners. A new one here appears in the list of every piece that uses them. */
export const pictures = {
  logo: {
    label: 'Kick & Dunk',
    width: 262,
    paint(pen, { main, second, line }) {
      pen.save();
      pen.translate(66, 4);
      football(pen, 31, '#cfc4e2', line);
      pen.translate(43, 0);
      basketball(pen, 28, second, line);
      pen.restore();
      word(pen, 'KICK', -118, -26, 33, main, line);
      word(pen, '&', -8, -39, 24, second, line);
      word(pen, 'DUNK', -96, 16, 36, main, line);
    },
  },
  initials: {
    label: 'KD and a crown',
    width: 90,
    paint(pen, { main, second, line }) {
      word(pen, 'KD', -27, -2, 40, main, line);
      pen.save();
      pen.translate(4, -34);
      pen.scale(0.42, 0.36);
      trace(pen, CROWN, true);
      pen.lineWidth = 9;
      pen.lineJoin = 'round';
      pen.strokeStyle = second;
      pen.stroke();
      pen.restore();
    },
  },
  football: { label: 'Football', width: 100, paint: (pen, { main, line }) => football(pen, 44, main, line) },
  basketball: { label: 'Basketball', width: 100, paint: (pen, { main, line }) => basketball(pen, 44, main, line) },
  crown: {
    label: 'Crown',
    width: 116,
    paint(pen, { main }) {
      pen.strokeStyle = main;
      pen.lineJoin = pen.lineCap = 'round';
      pen.lineWidth = 8;
      trace(pen, CROWN, true);
      pen.stroke();
      pen.lineWidth = 5;
      trace(pen, [[-30, 45], [36, 44]]);
      pen.stroke();
    },
  },
  bolt: {
    label: 'Lightning',
    width: 70,
    paint(pen, { main, line }) {
      trace(pen, BOLT, true);
      pen.lineWidth = 6;
      pen.lineJoin = 'miter';
      pen.strokeStyle = line;
      pen.stroke();
      pen.fillStyle = main;
      pen.fill();
    },
  },
  arrows: {
    label: 'Arrows',
    width: 250,
    paint(pen, { main }) {
      pen.strokeStyle = main;
      pen.lineWidth = 15;
      for (let i = 0; i < 5; i++) {
        const x = i * 44 - 100;
        trace(pen, [[x - 15, -38], [x + 14, 0], [x - 15, 38]]);
        pen.stroke();
      }
    },
  },
} satisfies Record<string, Picture>;

export type PictureId = keyof typeof pictures;

export const pictureChoices = Object.fromEntries(
  Object.entries(pictures).map(([id, { label }]) => [id, label]),
) as Record<PictureId, string>;

export function picture(id: string): Picture {
  return Object.hasOwn(pictures, id) ? pictures[id as PictureId] : pictures.logo;
}
