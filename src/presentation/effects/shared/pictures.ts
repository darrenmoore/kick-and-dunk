import { Color } from 'three';
import { badge } from '../../library/badge.ts';
import { vivid } from './sparks.ts';

/** Somebody's drawing on a sheet of 100 by 100 with 0,0 in the middle and y going DOWN, as in an SVG. */
type Draw = (pen: CanvasRenderingContext2D, color: string) => void;

const css = (color: string, white: number, black = 0) =>
  `#${new Color(color).lerp(new Color('#ffffff'), white).lerp(new Color('#000000'), black).getHexString()}`;

/** Light has to be brighter than cloth. */
const vividly = (color: string) => `#${vivid(color).getHexString()}`;

const shape = (d: string, fill?: string): Draw => (pen, color) => {
  pen.fillStyle = fill ?? css(color, 0.1);
  pen.fill(new Path2D(d));
};

const ball: Draw = (pen) => {
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(0, 0, 44, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#7a5cff';
  const patch = (x: number, y: number, r: number, turn: number) => {
    pen.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = turn + (i / 5) * Math.PI * 2;
      pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    pen.fill();
  };
  patch(0, 0, 15, -Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    patch(Math.cos(a) * 38, Math.sin(a) * 38, 13, a + Math.PI);
  }
};

const PICTURES: Readonly<Record<string, Draw>> = {
  star: shape('M0-46 13-15 46-14 20 7 29 40 0 21-29 40-20 7-46-14-13-15Z', '#ffd23f'),
  heart: shape('M0 40C-60 0-44-40-18-38-6-37 0-28 0-22 0-28 6-37 18-38 44-40 60 0 0 40Z', '#ff4f8b'),
  crown: shape('M-46 30-50-24-24-2 0-40 24-2 50-24 46 30Z', '#ffd23f'),
  ball,
};

/** A number as it is on a shirt. */
const digits = (text: string): Draw => (pen, color) => {
  pen.font = `italic 900 ${text.length > 1 ? 66 : 96}px 'Exo 2', 'Trebuchet MS', sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineJoin = 'round';
  pen.lineWidth = 15;
  pen.strokeStyle = vividly(color);
  pen.strokeText(text, 0, 4);
  pen.fillStyle = '#ffffff';
  pen.fillText(text, 0, 4);
};

/** A team's animal in the team's colours. Its ink is left out, so that the parts stay apart. */
const animal = (name: string): Draw => (pen, color) => {
  const inks: Readonly<Record<string, string>> = {
    a: css(vividly(color), 0.1), b: css(vividly(color), 0.5), c: css(vividly(color), 0), w: '#f2f7ff', fang: '#ffffff', eye: '#ffd23f', gold: '#ffd23f', tongue: '#ff5a78',
  };
  const drawing = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${badge(name)}</svg>`, 'image/svg+xml');
  for (const path of drawing.querySelectorAll('path')) {
    const ink = inks[path.getAttribute('class') ?? ''];
    pen.save();
    if (path.closest('[transform]')) pen.scale(-1, 1);
    // Ink takes away what is under it.
    pen.globalCompositeOperation = ink ? 'source-over' : 'destination-out';
    pen.fillStyle = ink ?? '#000000';
    pen.fill(new Path2D(path.getAttribute('d') ?? ''));
    pen.restore();
  }
};

export interface Dot { x: number; y: number; color: Color }

/**
 * A picture as dots, from -0.5 to 0.5 with y going up. `name` is one of the pictures here, `number-7`, or `badge-wolf`.
 * Anything it does not know is a star.
 */
export function pictureDots(name: string, color: string, apart: number): Dot[] {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) return [];
  pen.setTransform(1.2, 0, 0, 1.2, 64, 64);
  const [kind, which = ''] = name.split('-');
  const draw = kind === 'number' ? digits(which) : kind === 'badge' ? animal(which) : PICTURES[name] ?? PICTURES.star;
  draw?.(pen, color);
  const { data } = pen.getImageData(0, 0, 128, 128);
  const dots: Dot[] = [];
  for (let row = 0, y = apart / 2; y < 128; y += apart * 0.87, row++) {
    for (let x = row % 2 ? apart / 2 : apart; x < 128; x += apart) {
      const at = (Math.floor(y) * 128 + Math.floor(x)) * 4;
      const [r = 0, g = 0, b = 0, cover = 0] = data.subarray(at, at + 4);
      if (cover > 128) dots.push({ x: x / 128 - 0.5, y: 0.5 - y / 128, color: new Color().setRGB(r / 255, g / 255, b / 255, 'srgb') });
    }
  }
  return dots;
}
