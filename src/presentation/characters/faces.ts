import { Color } from 'three';
import { cfg } from '../../content/config.ts';
import type { Look } from './look.ts';
import { shade } from './shapes.ts';

// Everything is in degrees from the middle of the face, x towards the player's left and y UP.

type Pen = CanvasRenderingContext2D;

interface Face {
  label: string;
  /** How high the top lid is: at the nose, two pulls on the curve, and at the outside. Or an eye that is shut. */
  lid: readonly [inner: number, near: number, far: number, outer: number] | 'shut' | 'laughing';
  /** How big the coloured part is. Smaller looks frightened. */
  iris: number;
  /** How high the brow is by the nose, in its middle and at its tip. */
  brow: readonly [inner: number, middle: number, outer: number];
  /** How much higher the brow on the player's left is. */
  cocked: number;
  mouth(pen: Pen, line: string): void;
}

const css = (color: Color) => `#${color.getHexString()}`;

export function oval(pen: Pen, fill: string, x: number, y: number, rx: number, ry: number, tilt = 0) {
  pen.fillStyle = fill;
  pen.beginPath();
  pen.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
  pen.fill();
}

/** An open mouth: dark inside, a tongue, and teeth along the top lip if `teeth` is more than 0. */
function open(pen: Pen, line: string, lip: () => void, jaw: () => void, tongue: readonly [number, number, number, number], teeth: number) {
  pen.fillStyle = '#8c2f3f';
  pen.beginPath();
  lip();
  jaw();
  pen.fill();
  pen.save();
  pen.clip();
  oval(pen, '#ff8e8e', ...tongue);
  if (teeth) stroke(pen, '#ffffff', teeth, lip);
  pen.restore();
  stroke(pen, line, 1.8, lip);
}

function stroke(pen: Pen, ink: string, width: number, path: () => void) {
  pen.strokeStyle = ink;
  pen.lineWidth = width;
  pen.beginPath();
  path();
  pen.stroke();
}

/** A one-sided grin. */
function grin(pen: Pen, line: string) {
  open(pen, line, () => {
    pen.moveTo(-10, -26.5);
    pen.quadraticCurveTo(3, -32.5, 14, -20.5);
  }, () => {
    pen.bezierCurveTo(14, -33, 6, -38.5, 0, -37.5);
    pen.quadraticCurveTo(-7, -36, -10, -26.5);
  }, [2, -39.5, 7, 5], 8);
  stroke(pen, line, 1.8, () => {
    pen.moveTo(14, -20.5);
    pen.quadraticCurveTo(15.5, -19.5, 17, -20.5);
  });
}

/** Everything showing. */
function laugh(pen: Pen, line: string) {
  open(pen, line, () => {
    pen.moveTo(-16, -21.5);
    pen.quadraticCurveTo(0, -27, 16, -21.5);
  }, () => {
    pen.bezierCurveTo(15, -36, 7, -42, 0, -42);
    pen.bezierCurveTo(-7, -42, -15, -36, -16, -21.5);
  }, [0, -43, 9, 7], 8);
}

/** The first is how a player looks unless told otherwise. They are painted side by side in one picture, see artwork.ts. */
export const faces = {
  cheeky: { label: 'Cheeky', lid: [1, 11.5, 16.5, 7], iris: 1, brow: [16, 24.5, 18], cocked: 3, mouth: grin },
  happy: {
    label: 'Happy', lid: [2, 14, 17.5, 6], iris: 1.06, brow: [20, 30, 21], cocked: 0,
    mouth: laugh,
  },
  determined: {
    label: 'Determined', lid: [-1.5, 5, 13, 9.5], iris: 0.96, brow: [8, 19, 24], cocked: 0,
    mouth: (pen, line) => stroke(pen, line, 2.4, () => {
      pen.moveTo(-9, -30);
      pen.quadraticCurveTo(3, -32.5, 12, -26);
      pen.moveTo(9.5, -24.5);
      pen.quadraticCurveTo(12.5, -24.5, 13.5, -27);
    }),
  },
  shocked: {
    label: 'Shocked', lid: [3, 17.5, 19, 7], iris: 0.62, brow: [25, 32, 25], cocked: 0,
    mouth: (pen, line) => {
      oval(pen, line, 0, -33.5, 8, 9.6);
      oval(pen, '#8c2f3f', 0, -33.5, 6.4, 8);
      oval(pen, '#ff8e8e', 0, -38, 4.6, 3.2);
    },
  },
  fedUp: {
    label: 'Fed up', lid: [7, 9, 4.5, -1], iris: 0.94, brow: [23, 21, 12], cocked: 0,
    mouth: (pen, line) => stroke(pen, line, 2.4, () => {
      pen.moveTo(-11, -33.5);
      pen.bezierCurveTo(-6, -26, 5, -26, 10, -34.5);
      pen.moveTo(-3.5, -36.5);
      pen.quadraticCurveTo(0, -35.5, 3.5, -36.5);
    }),
  },
  laughing: { label: 'Laughing', lid: 'laughing', iris: 1, brow: [20, 31, 22], cocked: 0, mouth: laugh },
  blink: { label: 'Blink', lid: 'shut', iris: 1, brow: [15, 23, 17], cocked: 3, mouth: grin },
} satisfies Record<string, Face>;

export type FaceId = keyof typeof faces;
export const faceIds = Object.keys(faces) as FaceId[];
export const USUAL_FACE: FaceId = 'cheeky';

function drawEye(pen: Pen, side: number, { lid, iris: size }: Face, { eyes, skin }: Look, line: string) {
  pen.save();
  pen.translate(side * 22, -4);
  pen.scale(1.17, 1.17);
  if (lid === 'shut' || lid === 'laughing') {
    const [ends, middle] = lid === 'shut' ? [-1, -8.5] : [-5, 13];
    stroke(pen, line, 3.4, () => {
      pen.moveTo(-side * 10, ends);
      pen.quadraticCurveTo(0, middle, side * 10.5, ends);
      if (lid === 'shut') pen.lineTo(side * 13.5, ends + 2);
    });
    pen.restore();
    return;
  }

  const [inner, near, far, outer] = lid;
  const top = () => {
    pen.moveTo(-side * 10.5, inner);
    pen.bezierCurveTo(-side * 9.5, near, side * 2, far, side * 10.5, outer);
  };
  pen.save();
  pen.beginPath();
  top();
  pen.bezierCurveTo(side * 12, -7, side * 7, -14.5, 0, -14.5);
  pen.bezierCurveTo(-side * 7, -14.5, -side * 11.5, -8, -side * 10.5, inner);
  pen.fillStyle = '#ffffff';
  pen.fill();
  pen.clip();
  const x = -side * 0.8;
  oval(pen, css(shade(eyes, -0.45)), x, -1, 8.2 * size, 11.5 * size);
  oval(pen, css(eyes), x, -1 - 2.5 * size, 6.8 * size, 8.5 * size);
  oval(pen, css(shade(eyes, 0.35)), x, -1 - 6.5 * size, 4.6 * size, 4.2 * size);
  oval(pen, line, x, -0.5, 4.2 * size, 6.2 * size);
  // The lid's shadow, so the eye sits in the head.
  pen.globalAlpha = 0.35;
  stroke(pen, css(shade(skin, -0.6)), 6, top);
  pen.globalAlpha = 1;
  // Both eyes catch the light on the same side, or she looks cross-eyed.
  oval(pen, '#ffffff', -3.8 * size, 4.4 * size, 3 * size, 3.7 * size);
  oval(pen, '#ffffff', 3 * size, -5.5 * size, 1.5 * size, 2 * size);
  pen.restore();

  stroke(pen, line, 3.4, () => {
    top();
    pen.lineTo(side * 14, outer + 2.4);
  });
  pen.restore();
}

export function drawFace(pen: Pen, look: Look, id: FaceId) {
  const face: Face = faces[id];
  const { line, blush } = cfg('characters.look.face');
  pen.lineCap = 'round';
  pen.lineJoin = 'round';

  for (const side of [1, -1]) {
    pen.globalAlpha = 0.35;
    oval(pen, blush, side * 40, -24, 8, 5.5);
    pen.globalAlpha = 1;
    drawEye(pen, side, face, look, line);

    const [inner, middle, outer] = face.brow;
    const up = side > 0 ? face.cocked : 0;
    const thick = look.brow;
    pen.fillStyle = css(shade(look.hair, -0.42));
    pen.beginPath();
    pen.moveTo(side * 10, inner - thick / 2 + up / 3);
    pen.quadraticCurveTo(side * 23, middle - thick / 2 + up, side * 37, outer + up);
    pen.quadraticCurveTo(side * 25, middle + thick / 2 + 2 + up, side * 9.5, inner + thick / 2 + up / 3);
    pen.closePath();
    pen.fill();
  }
  face.mouth(pen, line);
}
