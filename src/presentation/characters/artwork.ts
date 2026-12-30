import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import { drawFace, type FaceId, faceIds } from './faces.ts';
import type { Look } from './look.ts';
import { shade } from './shapes.ts';

// One picture per player: every face, and the shirt number in the last cell. The head shows the first face, and
// the material slides it along to another (materials.ts), so changing face draws nothing.
const CELL = 448;
const ACROSS = 4;
const DOWN = 2;
const WIDTH = CELL * ACROSS;
const HEIGHT = CELL * DOWN;

interface Cell { x: number; y: number }
const cell = (n: number): Cell => ({ x: (n % ACROSS) * CELL, y: Math.floor(n / ACROSS) * CELL });

/** The face covers this much of the head, in degrees (see head.ts). */
export const FACE = { ...cell(0), area: { left: -72, right: 72, top: 46, bottom: -62 } };
export const NUMBER = cell(ACROSS * DOWN - 1);

/** How far along the picture a face is from the first, and how much of the picture one takes up. */
export function faceShift(id: FaceId): readonly [u: number, v: number] {
  const { x, y } = cell(faceIds.indexOf(id));
  return [x / WIDTH, -y / HEIGHT];
}
export const FACE_SIZE = [1 / ACROSS, 1 / DOWN] as const;

/** Shapes that show the picture are white so that only the picture colours them. */
export const PAINTED = new Color('#ffffff');
/** The corner of the picture that is always white, for shapes with a colour of their own. */
const PLAIN = 16;
export const PLAIN_UV = [1 - PLAIN / 2 / WIDTH, PLAIN / 2 / HEIGHT] as const;

/** Keeps clear of the neighbouring picture and the plain corner, which bleed further in the smaller a player is drawn. */
const MARGIN = PLAIN * 1.5;
const inset = (t: number) => MARGIN + t * (CELL - 2 * MARGIN);
export const uvIn = ({ x, y }: Cell) => (u: number, v: number) => [(x + inset(u)) / WIDTH, 1 - (y + inset(v)) / HEIGHT] as const;

/** Draws on the face in degrees from its middle, x towards the player's left and y UP. */
export type FacePaint = (ctx: CanvasRenderingContext2D, look: Look) => void;

const css = (color: Color) => `#${color.getHexString()}`;

function drawNumber(ctx: CanvasRenderingContext2D, look: Look) {
  const text = String(look.number);
  ctx.font = `900 ${CELL * 0.92}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineJoin = 'round';
  const size = ctx.measureText(text);
  const room = CELL * 0.86;
  const height = size.actualBoundingBoxAscent + size.actualBoundingBoxDescent;
  ctx.scale(Math.min(1, room / size.width), room / height);
  ctx.translate(0, height / 2 - size.actualBoundingBoxDescent);
  ctx.lineWidth = CELL * 0.07;
  ctx.strokeStyle = css(shade(look.shirt, -0.45));
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = css(look.digits);
  ctx.fillText(text, 0, 0);
}

export function paintArtwork(look: Look, extraPaint: readonly FacePaint[]): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  // It is painted once and then read to make the texture. Painted by the graphics card, everybody waits 50 ms for that, and My player missed short presses.
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('This browser cannot draw the player artwork');

  // The backgrounds are the colours of the head and shirt underneath, so no edge shows.
  ctx.fillStyle = css(look.skin);
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = css(look.shirt);
  ctx.fillRect(NUMBER.x, NUMBER.y, CELL, CELL);

  const { left, right, top, bottom } = FACE.area;
  faceIds.forEach((id, n) => {
    const { x, y } = cell(n);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, CELL, CELL);
    ctx.clip();
    ctx.translate(x + MARGIN, y + MARGIN);
    ctx.scale((CELL - 2 * MARGIN) / (right - left), -(CELL - 2 * MARGIN) / (top - bottom));
    ctx.translate(-left, -top);
    drawFace(ctx, look, id);
    for (const paint of extraPaint) paint(ctx, look);
    ctx.restore();
  });

  ctx.save();
  ctx.translate(NUMBER.x + CELL / 2, NUMBER.y + CELL / 2);
  drawNumber(ctx, look);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(WIDTH - PLAIN, HEIGHT - PLAIN, PLAIN, PLAIN);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
