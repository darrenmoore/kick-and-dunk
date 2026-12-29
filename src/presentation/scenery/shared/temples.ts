import { Color } from 'three';
import { css, mix, repeatable } from './build.ts';

type Pen = CanvasRenderingContext2D;
type Points = readonly (readonly [x: number, y: number])[];

export interface TempleInks {
  gold: string;
  roof: string;
  roofEdge: string;
  /** The side of things that the lamps do not reach. */
  shade: string;
  trees: string;
  lights: string;
}

/** How big the picture of the far bank is, in centimetres beside the fence. */
export const BANK = { width: 2700, height: 290 } as const;

const rgba = (color: string | Color, strength: number) => {
  const { r, g, b } = new Color(color).convertLinearToSRGB();
  return `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)} / ${strength})`;
};

/**
 * Everything on the far bank of the river, from left to right. The pen has 0,0 at the water in the middle, with y
 * up. The tall things stand to the left and right, because the score covers the middle.
 */
export function paintBank(pen: Pen, inks: TempleInks): void {
  const random = repeatable(41);
  const { gold, roof, roofEdge, shade, trees, lights } = inks;
  const pale = css(mix(gold, '#fff6d0', 0.62));
  const deep = css(mix(gold, shade, 0.55));
  const dark = css(mix(shade, '#0c0820', 0.45));
  const half = BANK.width / 2;

  function shape(points: Points) {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    pen.closePath();
  }
  /** Light in the middle and dark at the sides, as if round. */
  function round(x: number, wide: number, light = pale, middle = gold, side = deep) {
    const across = pen.createLinearGradient(x - wide, 0, x + wide, 0);
    for (const [at, ink] of [[0, side], [0.22, middle], [0.42, light], [0.6, middle], [1, side]] as const) across.addColorStop(at, ink);
    return across;
  }
  function soft(x: number, y: number, radius: number, ink: string, strength: number) {
    const light = pen.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, rgba(ink, strength));
    light.addColorStop(0.4, rgba(ink, strength * 0.38));
    light.addColorStop(1, rgba(ink, 0));
    pen.fillStyle = light;
    pen.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  /** A row of small bright bulbs along a line, as on the night of a festival. */
  function bulbs(points: Points, every = 5, size = 0.85) {
    let left = 0;
    points.forEach(([x, y], i) => {
      const [fromX, fromY] = points[i - 1] ?? [x, y];
      const long = Math.hypot(x - fromX, y - fromY);
      for (; left < long; left += every) {
        const [at, up] = [fromX + ((x - fromX) * left) / long, fromY + ((y - fromY) * left) / long];
        pen.fillStyle = rgba(lights, 0.3);
        pen.beginPath();
        pen.arc(at, up, size * 2.3, 0, 7);
        pen.fill();
        pen.fillStyle = '#fff3c4';
        pen.beginPath();
        pen.arc(at, up, size, 0, 7);
        pen.fill();
      }
      left -= long;
    });
  }
  /** Things standing in front of a warm lamp are brightest at the foot. */
  function litFromBelow(x: number, wide: number, high: number, strength = 0.5) {
    pen.globalCompositeOperation = 'source-atop';
    const up = pen.createLinearGradient(0, 0, 0, high);
    up.addColorStop(0, rgba('#fff0a8', strength));
    up.addColorStop(0.5, rgba('#ffb040', strength * 0.25));
    up.addColorStop(1, rgba('#ffb040', 0));
    pen.fillStyle = up;
    pen.fillRect(x - wide, 0, wide * 2, high);
    pen.globalCompositeOperation = 'source-over';
  }
  /** A thin line that curls up at its end, like the horns of a temple roof. */
  function horn(x: number, y: number, way: number, size: number) {
    pen.strokeStyle = pale;
    pen.lineCap = 'round';
    pen.lineWidth = size * 0.17;
    pen.beginPath();
    pen.moveTo(x, y - size * 0.1);
    pen.quadraticCurveTo(x + way * size * 0.5, y + size * 0.15, x + way * size * 0.24, y + size * 0.95);
    pen.stroke();
  }

  /** A bell with a very long thin tip. */
  function bell(x: number, y0: number, h: number, light = pale, middle = gold, side = deep) {
    const at = (up: number) => y0 + up * h;
    pen.fillStyle = round(x, h * 0.25, light, middle, side);
    for (const [from, to, wide] of [[0, 0.07, 0.3], [0.07, 0.125, 0.262], [0.125, 0.17, 0.226], [0.17, 0.2, 0.2]] as const) {
      pen.fillRect(x - wide * h, at(from), wide * h * 2, (to - from) * h + 0.5);
      pen.fillStyle = rgba(dark, 0.45);
      pen.fillRect(x - wide * h, at(from), wide * h * 2, h * 0.012);
      pen.fillStyle = rgba('#fff6d0', 0.75);
      pen.fillRect(x - wide * h, at(to) - h * 0.014, wide * h * 2, h * 0.012);
      pen.fillStyle = round(x, h * 0.25, light, middle, side);
    }
    pen.fillStyle = round(x, h * 0.18, light, middle, side);
    pen.beginPath();
    pen.moveTo(x - h * 0.185, at(0.2));
    pen.bezierCurveTo(x - h * 0.15, at(0.24), x - h * 0.145, at(0.33), x - h * 0.115, at(0.385));
    pen.quadraticCurveTo(x - h * 0.09, at(0.425), x, at(0.43));
    pen.quadraticCurveTo(x + h * 0.09, at(0.425), x + h * 0.115, at(0.385));
    pen.bezierCurveTo(x + h * 0.145, at(0.33), x + h * 0.15, at(0.24), x + h * 0.185, at(0.2));
    pen.fill();
    pen.fillRect(x - h * 0.062, at(0.42), h * 0.124, h * 0.05);
    pen.fillStyle = round(x, h * 0.06, light, middle, side);
    shape([[x - h * 0.052, at(0.47)], [x + h * 0.052, at(0.47)], [x + h * 0.016, at(0.74)], [x + h * 0.004, at(1)], [x - h * 0.004, at(1)], [x - h * 0.016, at(0.74)]]);
    pen.fill();
    pen.fillStyle = rgba(dark, 0.4);
    for (let i = 0; i < 9; i++) pen.fillRect(x - h * 0.05, at(0.49 + i * 0.027), h * 0.1, h * 0.007);
    pen.fillStyle = '#fffbe0';
    pen.beginPath();
    pen.arc(x, at(0.99), Math.max(1.2, h * 0.009), 0, 7);
    pen.fill();
  }

  /** The tower by the river: steep steps, then a rounded, ribbed top with a crown. */
  function tower(x: number, y0: number, h: number) {
    const at = (up: number) => y0 + up * h;
    const stone = css(mix(gold, '#fff0dc', 0.5));
    const stoneShade = css(mix(gold, shade, 0.42));
    const step = (from: number, to: number, wide: number, top: number) => {
      pen.fillStyle = round(x, wide * h, '#fff8e4', stone, stoneShade);
      shape([[x - wide * h, at(from)], [x + wide * h, at(from)], [x + top * h, at(to)], [x - top * h, at(to)]]);
      pen.fill();
      pen.fillStyle = rgba(dark, 0.32);
      const niches = Math.max(3, Math.round(wide * 34));
      for (let i = 0; i < niches; i++) {
        pen.fillRect(x + ((i + 0.5) / niches - 0.5) * top * h * 1.9 - h * 0.006, at(from + (to - from) * 0.2), h * 0.013, (to - from) * h * 0.5);
      }
      pen.fillStyle = rgba('#fffbe0', 0.9);
      pen.fillRect(x - top * h, at(to) - h * 0.012, top * h * 2, h * 0.012);
    };
    step(0, 0.09, 0.32, 0.3);
    step(0.09, 0.17, 0.265, 0.24);
    step(0.17, 0.25, 0.21, 0.18);
    step(0.25, 0.33, 0.155, 0.125);
    step(0.33, 0.4, 0.11, 0.09);
    pen.fillStyle = round(x, h * 0.1, '#fff8e4', stone, stoneShade);
    const outline = () => {
      pen.beginPath();
      pen.moveTo(x - h * 0.078, at(0.4));
      pen.bezierCurveTo(x - h * 0.098, at(0.55), x - h * 0.08, at(0.72), x - h * 0.036, at(0.84));
      pen.quadraticCurveTo(x - h * 0.02, at(0.87), x, at(0.88));
      pen.quadraticCurveTo(x + h * 0.02, at(0.87), x + h * 0.036, at(0.84));
      pen.bezierCurveTo(x + h * 0.08, at(0.72), x + h * 0.098, at(0.55), x + h * 0.078, at(0.4));
      pen.closePath();
    };
    outline();
    pen.fill();
    pen.save();
    outline();
    pen.clip();
    for (let i = 0; i < 9; i++) {
      const y = 0.41 + i * 0.05;
      pen.fillStyle = rgba(dark, 0.36);
      pen.fillRect(x - h * 0.1, at(y), h * 0.2, h * 0.011);
      pen.fillStyle = rgba('#fff6cc', 0.6);
      pen.fillRect(x - h * 0.1, at(y + 0.011), h * 0.2, h * 0.007);
    }
    pen.fillStyle = rgba(dark, 0.22);
    for (const rib of [-0.058, -0.03, 0.026, 0.054]) pen.fillRect(x + rib * h, at(0.4), h * 0.008, h * 0.5);
    pen.fillStyle = rgba(dark, 0.6);
    pen.beginPath();
    pen.ellipse(x, at(0.47), h * 0.021, h * 0.036, 0, 0, 7);
    pen.fill();
    pen.restore();
    pen.strokeStyle = pale;
    pen.lineCap = 'round';
    pen.lineWidth = h * 0.009;
    for (const [lean, tall] of [[0, 1], [-0.02, 0.945], [0.02, 0.945]] as const) {
      pen.beginPath();
      pen.moveTo(x, at(0.87));
      pen.quadraticCurveTo(x + lean * h * 1.3, at(0.9), x + lean * h, at(tall));
      pen.stroke();
    }
  }

  /** One sheet of tiled roof between a ridge and its eaves, hollow like a hammock, with a bright border. */
  function tiles(ridge: readonly [number, number, number], eaves: readonly [number, number, number], ink = roof) {
    const [rx0, rx1, ry] = ridge;
    const [ex0, ex1, ey] = eaves;
    const tall = ry - ey;
    const trace = () => {
      pen.beginPath();
      pen.moveTo(rx0, ry);
      pen.quadraticCurveTo((rx0 + rx1) / 2, ry - tall * 0.09, rx1, ry);
      pen.quadraticCurveTo(rx1 + (ex1 - rx1) * 0.35, ey + tall * 0.42, ex1, ey);
      pen.lineTo(ex0, ey);
      pen.quadraticCurveTo(rx0 + (ex0 - rx0) * 0.35, ey + tall * 0.42, rx0, ry);
    };
    const down = pen.createLinearGradient(0, ey, 0, ry);
    down.addColorStop(0, css(mix(ink, '#ffd070', 0.42)));
    down.addColorStop(0.55, ink);
    down.addColorStop(1, css(mix(ink, shade, 0.42)));
    pen.fillStyle = down;
    trace();
    pen.fill();
    pen.save();
    trace();
    pen.clip();
    pen.fillStyle = rgba(dark, 0.17);
    for (let y = ey + 3; y < ry; y += 3.2) pen.fillRect(ex0, y, ex1 - ex0, 0.8);
    pen.lineWidth = tall * 0.2;
    pen.strokeStyle = roofEdge;
    trace();
    pen.stroke();
    pen.lineWidth = 3.2;
    pen.strokeStyle = pale;
    trace();
    pen.stroke();
    pen.restore();
  }

  function columns(x: number, wide: number, high: number, count: number) {
    pen.fillStyle = css(mix('#ffcf70', '#a03c28', 0.42));
    pen.fillRect(x - wide / 2, 0, wide, high);
    soft(x, high * 0.45, wide * 0.36, '#ffe9a0', 0.75);
    for (let i = 0; i < count; i++) {
      const at = x + (i / (count - 1) - 0.5) * (wide - 5);
      const thick = Math.min(4.2, wide / count / 2.4);
      pen.fillStyle = round(at, thick, '#fff0c0', gold, deep);
      pen.fillRect(at - thick / 2, 0, thick, high);
    }
    pen.fillStyle = css(mix(gold, '#fff0d8', 0.45));
    pen.fillRect(x - wide / 2 - 5, 0, wide + 10, 6);
    pen.fillStyle = rgba(dark, 0.4);
    pen.fillRect(x - wide / 2 - 5, 0, wide + 10, 1.6);
  }

  /** A hall seen from its side: one roof on another, lower and lower towards both ends. */
  function longHall(x: number, w: number, h: number) {
    columns(x, w * 0.88, h * 0.46, Math.round(w / 15));
    tiles([x - w * 0.46, x + w * 0.46, h * 0.56], [x - w * 0.54, x + w * 0.54, h * 0.36]);
    const roofs = [[0.45, 0.72, 0.5], [0.36, 0.86, 0.58], [0.25, 1, 0.66]] as const;
    for (const [reach, top, eave] of roofs) {
      tiles([x - w * reach, x + w * reach, h * top], [x - w * (reach + 0.055), x + w * (reach + 0.055), h * eave]);
      for (const way of [-1, 1]) {
        horn(x + way * w * reach, h * top, way, h * 0.13);
        horn(x + way * w * (reach + 0.055), h * eave, way, h * 0.07);
      }
      bulbs([[x - w * reach, h * top], [x, h * (top - 0.02)], [x + w * reach, h * top]], 6);
    }
    bulbs([[x - w * 0.53, h * 0.37], [x + w * 0.53, h * 0.37]], 6);
  }

  /** A hall seen from its front: steep pointed roofs, one before the other. */
  function frontHall(x: number, w: number, h: number) {
    columns(x, w * 0.8, h * 0.4, 6);
    const gable = (reach: number, top: number, eave: number, front: boolean) => {
      for (const way of [-1, 1]) {
        tiles([x, x + way * 0.5, h * (eave + 0.05)], [x, x + way * w * (reach + 0.1), h * (eave - 0.12)]);
      }
      const trace = () => {
        pen.beginPath();
        pen.moveTo(x, h * top);
        pen.quadraticCurveTo(x + w * reach * 0.34, h * (eave + (top - eave) * 0.36), x + w * reach, h * eave);
        pen.lineTo(x - w * reach, h * eave);
        pen.quadraticCurveTo(x - w * reach * 0.34, h * (eave + (top - eave) * 0.36), x, h * top);
        pen.closePath();
      };
      const face = pen.createLinearGradient(0, h * eave, 0, h * top);
      face.addColorStop(0, front ? '#fff0a8' : roof);
      face.addColorStop(1, front ? gold : css(mix(roof, shade, 0.4)));
      pen.fillStyle = face;
      trace();
      pen.fill();
      if (front) {
        pen.fillStyle = css(mix(roof, '#7a1830', 0.5));
        // Carved leaves that fan out from the middle.
        const [foot, reachUp] = [h * (eave + 0.05), h * (top - eave)];
        for (const [angle, long] of [[0, 0.6], [-0.62, 0.42], [0.62, 0.42], [-1.1, 0.42], [1.1, 0.42]] as const) {
          pen.beginPath();
          pen.ellipse(x + Math.sin(angle) * long * reachUp * 0.55, foot + Math.cos(angle) * long * reachUp * 0.55,
            reachUp * 0.055, long * reachUp * 0.42, -angle, 0, 7);
          pen.fill();
        }
      }
      pen.strokeStyle = roofEdge;
      pen.lineWidth = 5.5;
      trace();
      pen.stroke();
      pen.strokeStyle = pale;
      pen.lineWidth = 2.4;
      trace();
      pen.stroke();
      horn(x, h * top, x < 0 ? 1 : -1, h * 0.15);
      for (const way of [-1, 1]) horn(x + way * w * reach, h * eave, way, h * 0.08);
      bulbs([[x - w * reach, h * eave], [x - w * reach * 0.38, h * (eave + (top - eave) * 0.4)], [x, h * top],
        [x + w * reach * 0.38, h * (eave + (top - eave) * 0.4)], [x + w * reach, h * eave]], 6);
    };
    gable(0.4, 1, 0.54, false);
    gable(0.33, 0.84, 0.44, true);
    pen.fillStyle = '#fff3b0';
    shape([[x - w * 0.055, 6], [x + w * 0.055, 6], [x + w * 0.055, h * 0.2], [x, h * 0.29], [x - w * 0.055, h * 0.2]]);
    pen.fill();
    soft(x, h * 0.15, w * 0.3, '#ffe490', 0.7);
  }

  /** Four open sides and a roof of ever smaller steps, up to a needle. */
  function pavilion(x: number, w: number, h: number, steps = 7) {
    columns(x, w * 0.74, h * 0.3, 5);
    let y = h * 0.28;
    for (let i = 0; i < steps; i++) {
      const wide = w * 0.52 * (1 - i / steps) ** 0.85 + w * 0.035;
      const next = w * 0.52 * (1 - (i + 1) / steps) ** 0.85 + w * 0.035;
      const tall = (h * 0.4 * (steps - i + 2)) / ((steps * (steps + 5)) / 2);
      tiles([x - next, x + next, y + tall], [x - wide, x + wide, y], i % 2 ? roofEdge : roof);
      for (const way of [-1, 1]) horn(x + way * wide, y, way, tall * 0.55);
      y += tall * 0.9;
    }
    pen.fillStyle = round(x, w * 0.05);
    shape([[x - w * 0.045, y], [x + w * 0.045, y], [x + w * 0.014, y + (h - y) * 0.45], [x + 0.5, h], [x - 0.5, h], [x - w * 0.014, y + (h - y) * 0.45]]);
    pen.fill();
  }

  function bushes(top: number, waves: number, ink: string, shiny: number, from = -half, to = half) {
    const lit = css(mix(ink, lights, shiny));
    const at = (x: number) => top + (Math.sin((x / half) * Math.PI * 3 + top) + Math.sin((x / half) * Math.PI * 7 + top * 2)) * waves;
    for (let x = from; x < to; x += 13) {
      const size = random(8, 19);
      const y = at(x) - random(0, 9);
      for (const [dx, dy, r, color] of [[0, 0, size, ink], [size * 0.15, -size * 0.3, size * 0.62, lit], [0, size * 0.28, size * 0.72, ink]] as const) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(x + dx, y + dy, r, 0, 7);
        pen.fill();
      }
    }
    pen.fillStyle = ink;
    for (let x = from; x < to; x += 4) pen.fillRect(x, 0, 4.5, at(x) - 4);
  }

  function palm(x: number, h: number, lean: number, ink: string) {
    const [topX, topY] = [x + lean * h, h];
    pen.strokeStyle = ink;
    pen.lineCap = 'round';
    pen.lineWidth = h * 0.035;
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.quadraticCurveTo(x + lean * h * 0.2, h * 0.6, topX, topY);
    pen.stroke();
    for (let i = 0; i < 11; i++) {
      const angle = (i / 10) * Math.PI * 1.25 - Math.PI * 0.125;
      const long = h * random(0.27, 0.36);
      const [endX, endY] = [topX + Math.cos(angle) * long, topY + Math.sin(angle) * long * 0.62 - long * 0.3];
      const [midX, midY] = [topX + Math.cos(angle) * long * 0.55, topY + Math.sin(angle) * long * 0.75 + long * 0.1];
      pen.lineWidth = h * 0.012;
      pen.beginPath();
      pen.moveTo(topX, topY);
      pen.quadraticCurveTo(midX, midY, endX, endY);
      pen.stroke();
      pen.lineWidth = h * 0.011;
      for (let t = 0.18; t < 1; t += 0.09) {
        const on = (a: number, b: number, c: number) => a * (1 - t) ** 2 + 2 * b * t * (1 - t) + c * t * t;
        const [px, py] = [on(topX, midX, endX), on(topY, midY, endY)];
        const leaf = long * 0.32 * Math.sin((t * 0.75 + 0.2) * Math.PI);
        for (const side of [-0.35, 0.35]) {
          pen.beginPath();
          pen.moveTo(px, py);
          pen.lineTo(px + (Math.sign(Math.cos(angle)) * 0.35 + side) * leaf, py - leaf * 0.85);
          pen.stroke();
        }
      }
    }
  }

  /** A wooden house on legs in the water, with its lamps on. */
  function house(x: number, w: number, h: number, ink: string) {
    pen.fillStyle = dark;
    for (const leg of [-0.42, -0.14, 0.14, 0.42]) pen.fillRect(x + leg * w - 1.2, 0, 2.4, h * 0.3);
    pen.fillStyle = css(mix(ink, shade, 0.3));
    pen.fillRect(x - w / 2, h * 0.26, w, h * 0.36);
    pen.fillStyle = css(mix(ink, dark, 0.45));
    pen.fillRect(x - w * 0.57, h * 0.23, w * 1.14, h * 0.05);
    for (const at of [-0.28, 0, 0.28]) {
      pen.fillStyle = '#ffdc80';
      pen.fillRect(x + at * w - w * 0.08, h * 0.34, w * 0.16, h * 0.2);
      soft(x + at * w, h * 0.44, w * 0.22, lights, 0.45);
    }
    const top = pen.createLinearGradient(0, h * 0.6, 0, h);
    top.addColorStop(0, css(mix(ink, '#ffb060', 0.35)));
    top.addColorStop(1, css(mix(ink, shade, 0.5)));
    pen.fillStyle = top;
    shape([[x - w * 0.62, h * 0.57], [x + w * 0.62, h * 0.57], [x + w * 0.36, h], [x - w * 0.36, h]]);
    pen.fill();
  }

  const misty = css(mix(css(mix(trees, shade, 0.6)), lights, 0.2));
  const between = css(mix(css(mix(trees, shade, 0.25)), lights, 0.08));

  // Far away, nearly lost in the evening light.
  pen.globalAlpha = 0.55;
  for (const [x, h] of [[-1010, 150], [-395, 128], [-215, 98], [236, 112], [452, 138], [1120, 168]] as const) {
    bell(x, 30, h, css(mix(misty, '#ffc080', 0.4)), misty, css(mix(misty, shade, 0.3)));
  }
  pen.globalAlpha = 0.85;
  bushes(74, 9, misty, 0.13);
  pen.globalAlpha = 1;
  for (const [x, h, lean] of [[-1230, 150, 0.1], [-575, 138, -0.12], [-330, 118, 0.1], [130, 108, -0.1], [365, 132, 0.12], [1010, 150, 0.08], [1290, 146, -0.1]] as const) {
    palm(x, h, lean, css(mix(css(mix(trees, shade, 0.4)), lights, 0.08)));
  }

  // Lamplight in the air behind the great buildings. It has to fade out before the top of the picture.
  for (const [x, y, r] of [[-690, 100, 185], [-820, 60, 220], [-560, 60, 220], [-1060, 70, 210], [690, 80, 205], [480, 60, 220], [930, 90, 195], [1100, 75, 210], [0, 50, 230]] as const) soft(x, y, r, lights, 0.42);

  bushes(47, 8, between, 0.2);

  tower(-690, 18, 246);
  tower(-812, 12, 132);
  tower(-566, 12, 132);
  bulbs([[-767, 40], [-613, 40]], 6);
  bulbs([[-752, 60], [-628, 60]], 6);
  bulbs([[-736, 79.5], [-644, 79.5]], 6);
  bulbs([[-721, 98.5], [-659, 98.5]], 6);

  frontHall(-1050, 190, 178);
  pavilion(-925, 74, 142, 6);
  bell(-1195, 12, 172);

  // To the right of the badge beside the score.
  longHall(690, 268, 150);
  const spire = 928;
  bell(spire, 10, 262);
  for (const [y, reach] of [[28, 74], [43, 66], [55, 57]] as const) bulbs([[spire - reach, y], [spire + reach, y]], 6);
  bell(spire - 92, 10, 104);
  bell(spire + 94, 10, 118);
  frontHall(1130, 180, 176);
  pavilion(1272, 88, 176, 7);

  pavilion(-438, 72, 128, 6);
  pavilion(362, 62, 108, 5);
  pavilion(470, 74, 126, 6);

  for (const [x, w, h, ink] of [[-318, 62, 58, '#7a4a3a'], [-236, 74, 66, '#5a6a4a'], [-150, 58, 54, '#8a4a3a'], [146, 66, 60, '#6a5a3a'], [232, 72, 66, '#8a4a3a'], [298, 50, 52, '#4a6a5a']] as const) {
    house(x, w, h, ink);
  }
  longHall(0, 168, 82);

  // Bushes at their feet, a wall along the water, and a lamp every few steps.
  bushes(13, 4, css(mix(trees, '#000000', 0.12)), 0.28);
  const wall = pen.createLinearGradient(0, 0, 0, 11);
  wall.addColorStop(0, css(mix(shade, '#0c0820', 0.35)));
  wall.addColorStop(1, css(mix(gold, shade, 0.5)));
  pen.fillStyle = wall;
  pen.fillRect(-half, 0, half * 2, 10);
  pen.fillStyle = rgba(pale, 0.85);
  pen.fillRect(-half, 9.4, half * 2, 1.5);
  for (let x = -half + 22; x < half; x += 45) {
    pen.fillStyle = dark;
    pen.fillRect(x - 0.8, 9, 1.6, 17);
    soft(x, 27, 17, lights, 0.85);
    pen.fillStyle = '#fff6d0';
    pen.beginPath();
    pen.arc(x, 27, 2.6, 0, 7);
    pen.fill();
  }
  litFromBelow(0, half, 130, 0.22);
}
