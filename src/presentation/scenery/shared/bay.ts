import { Color } from 'three';
import { css, mix, repeatable } from './build.ts';
import { type BlossomInks, puff } from './blossom.ts';

type Pen = CanvasRenderingContext2D;
type Random = ReturnType<typeof repeatable>;

/** How much of the bay is painted, in metres as they look beside the fence. 0,0 is the middle of the far waterline. */
export const BAY = { width: 46, height: 2.7 } as const;

/** Where the cable car goes from and to: just above the trees by the beach, where a close camera sees
 * it too, and the top of the round mountain. */
export const STATIONS = { low: { x: 11.3, y: 0.4 }, high: { x: 6.72, y: 1.62 } } as const;

/** How far behind the fence the promenade ends. */
export const PROMENADE = 1.75;
/** How far behind the fence the sea begins in the middle, and how much further back at the ends of the beach. */
export const SHORE = { middle: 2.75, ends: 1.6, from: 3.5, to: 13 } as const;

/** How far behind the fence the sea begins at `x`. The beach is a wide curve, so it is broader to the left and right. */
export function shoreAt(x: number): number {
  const t = Math.max(0, Math.min(1, (Math.abs(x) - SHORE.from) / (SHORE.to - SHORE.from)));
  return SHORE.middle + SHORE.ends * t * t * (3 - 2 * t);
}

export interface BayInks { rock: string; jungle: string; haze: string; light: string; shade: string }

/** A round granite mountain, as if it had been blown up from below. `lean` moves its top to the left or right. */
function dome(pen: Pen, x: number, wide: number, high: number, lean: number) {
  pen.beginPath();
  pen.moveTo(x - wide, 0.3);
  pen.bezierCurveTo(x - wide * 0.72, -high * 0.2, x - wide * 0.6 + lean, -high, x + lean, -high);
  pen.bezierCurveTo(x + wide * 0.46 + lean, -high, x + wide * 0.62, -high * 0.34, x + wide, 0.3);
}

function mountain(pen: Pen, random: Random, at: { x: number; wide: number; high: number; lean: number }, { rock, light, shade, jungle }: BayInks, far: number, haze: string) {
  const { x, wide, high, lean } = at;
  const away = (ink: Color) => css(ink.lerp(new Color(haze), far));
  dome(pen, x, wide, high, lean);
  const body = pen.createLinearGradient(x - wide * 0.8, 0, x + wide * 0.8, 0);
  body.addColorStop(0, away(mix(rock, light, 0.62)));
  body.addColorStop(0.36, away(mix(rock, light, 0.24)));
  body.addColorStop(0.62, away(mix(rock, shade, 0.3)));
  body.addColorStop(1, away(mix(rock, shade, 0.66)));
  pen.fillStyle = body;
  pen.fill();
  pen.save();
  dome(pen, x, wide, high, lean);
  pen.clip();
  // Rain has run down the bare rock for a very long time.
  pen.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const side = random(-0.86, 0.86);
    const from = random(0, 0.6);
    const to = Math.min(1, from + random(0.15, 0.5));
    // Down the rock from its top, following its side.
    const point = (t: number): [number, number] => [x + lean + side * wide * (0.16 + 0.72 * t ** 1.35), -high * (1 - t ** 1.6) + 0.04];
    pen.strokeStyle = away(side < -0.05 ? mix(rock, light, random(0.25, 0.65)) : mix(rock, shade, random(0.3, 0.8)));
    pen.globalAlpha = random(0.25, 0.6);
    pen.lineWidth = random(0.014, 0.05);
    pen.beginPath();
    pen.moveTo(...point(from));
    pen.quadraticCurveTo(...point((from + to) / 2), ...point(to));
    pen.stroke();
  }
  pen.globalAlpha = 1;
  // Bushes in the cracks.
  const leaves = leafInks(jungle, light, shade, far, haze);
  for (let i = 0; i < 9; i++) {
    const side = random(-0.6, 0.75);
    const t = random(0.35, 0.8);
    puff(pen, random, x + lean + side * wide * (0.16 + 0.72 * t), -high * (1 - t ** 1.6), random(0.04, 0.1), leaves, 16);
  }
  pen.restore();
  for (let i = 0; i < 7; i++) puff(pen, random, x + lean + (i / 6 - 0.45) * wide * 0.42, -high + 0.02 + Math.abs(i - 3) * 0.018, random(0.05, 0.085), leaves, 18);
}

const leafInks = (jungle: string, light: string, shade: string, far: number, haze: string): BlossomInks => ({
  shade: mix(jungle, shade, 0.5).lerp(new Color(haze), far),
  main: new Color(jungle).lerp(new Color(haze), far),
  light: mix(jungle, light, 0.6).lerp(new Color(haze), far),
});

/** A hill covered in trees, as a row of leafy balls along its outline and more of them inside. */
function woods(pen: Pen, random: Random, from: number, to: number, high: (t: number) => number, size: number, inks: BlossomInks) {
  pen.fillStyle = css(inks.shade);
  pen.beginPath();
  pen.moveTo(from, 0.3);
  for (let i = 0; i <= 40; i++) pen.lineTo(from + ((to - from) * i) / 40, -high(i / 40));
  pen.lineTo(to, 0.3);
  pen.fill();
  const across = Math.round((to - from) / (size * 0.85));
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i <= across; i++) {
      const t = (i + random(-0.4, 0.4)) / across;
      const top = high(Math.max(0, Math.min(1, t)));
      const y = top * (1 - row * 0.27) - size * 0.2;
      if (y < -0.05) continue;
      puff(pen, random, from + t * (to - from), -y, size * random(0.7, 1.15), inks, 26);
    }
  }
}

const PAINTS = ['#ff7a5c', '#ffc93d', '#3fc7c2', '#ff8fb0', '#7fd06a', '#fff1d6', '#5aa8f0', '#f2a24a', '#b98ae0', '#ffe07a'] as const;

/** Little houses up the hill, each in the colour its family likes best. */
function houses(pen: Pen, random: Random, x: number, wide: number, high: number, { shade, light }: BayInks) {
  for (let row = 8; row >= 0; row--) {
    const up = row / 9;
    const half = wide * (1 - up * 0.74);
    for (let at = -half + random(0, 0.1); at < half; at += random(0.15, 0.22)) {
      const [w, h] = [random(0.14, 0.2), random(0.13, 0.19)];
      const y = high * up * (1 - 0.32 * (at / wide) ** 2) + random(-0.015, 0.015);
      const paint = PAINTS[Math.floor(random(0, PAINTS.length))] ?? PAINTS[0];
      pen.fillStyle = css(mix(paint, light, 0.22));
      pen.fillRect(x + at, -y - h, w, h + 0.05);
      pen.fillStyle = css(mix(paint, shade, 0.42));
      pen.fillRect(x + at + w * 0.72, -y - h, w * 0.28, h + 0.05);
      pen.fillStyle = css(mix('#c8553a', light, random(0, 0.35)));
      pen.fillRect(x + at - 0.01, -y - h - 0.022, w + 0.02, 0.03);
      pen.fillStyle = css(mix('#3a4a7a', shade, 0.2));
      // One window, and only where there is room: two small ones look like a row of crosses from the pitch.
      if (w > 0.16) pen.fillRect(x + at + w * 0.2, -y - h * 0.74, 0.062, 0.062);
    }
    if (row % 2) puff(pen, random, x + random(-half, half), -high * up - 0.03, random(0.07, 0.11), leafInks('#3f9a4a', light, shade, 0, light), 18);
  }
}

/** White hotels along the beach, with awnings and balconies. */
function hotels(pen: Pen, random: Random, from: number, to: number, { shade, light }: BayInks) {
  for (const back of [true, false]) {
    for (let x = from; x < to; ) {
      const wide = random(0.24, 0.5);
      const middle = 1 - Math.abs((x - from) / (to - from) - 0.5) * 1.1;
      const high = (back ? random(0.42, 0.78) : random(0.2, 0.46)) * (0.5 + 0.6 * middle);
      const wall = mix(['#fff6e6', '#ffe3c4', '#e6f4f2', '#ffd9cc', '#fff0b8'][Math.floor(random(0, 5))] ?? '#fff6e6', back ? '#ffd0a0' : light, back ? 0.24 : 0.12);
      pen.fillStyle = css(wall);
      pen.fillRect(x, -high, wide, high + 0.1);
      pen.fillStyle = css(wall.clone().lerp(new Color(shade), 0.34));
      pen.fillRect(x + wide * 0.76, -high, wide * 0.24, high + 0.1);
      pen.fillStyle = css(wall.clone().lerp(new Color('#2f6f9a'), back ? 0.45 : 0.62));
      for (let y = 0.07; y < high - 0.05; y += 0.07) {
        for (let along = 0.035; along < wide * 0.74 - 0.03; along += 0.065) pen.fillRect(x + along, -high + y - 0.03, 0.04, 0.034);
      }
      if (!back) {
        pen.fillStyle = PAINTS[Math.floor(random(0, PAINTS.length))] ?? PAINTS[0];
        pen.fillRect(x + 0.02, -0.085, wide - 0.04, 0.04);
      }
      x += wide + random(0.0, back ? 0.05 : 0.16);
    }
  }
}

/** The whole bay. Units are metres, and up is negative, as on any canvas. */
export function paintBay(pen: Pen, inks: BayInks) {
  const random = repeatable(29);
  const { jungle, light, shade, haze } = inks;
  const half = BAY.width / 2;

  // Far away: round hills, one behind the other, nearly the colour of the air, with the sun on their left sides.
  for (const [ink, tops] of [
    [mix(haze, jungle, 0.16), [[-15.5, 1.7, 1.7], [-12.6, 1.1, 1.1], [-3.2, 1.5, 1.15], [-0.4, 0.8, 1.45], [1.3, 1.4, 1.0], [4.6, 1.3, 1.3], [12.8, 1.2, 1.6], [16.6, 2, 1.25]]],
    [mix(haze, jungle, 0.34), [[-18.5, 2, 1.5], [-13.8, 1.4, 0.95], [-5.4, 1.6, 0.95], [-2, 1.2, 0.7], [2.9, 1.1, 0.95], [8.6, 1.5, 0.8], [14.8, 1.6, 1.15], [19.5, 2, 1.5]]],
  ] as const) {
    for (const [at, wide, high] of [...tops].sort((a, b) => b[2] - a[2])) {
      pen.beginPath();
      pen.moveTo(at - wide * 2.4, 0.3);
      for (let t = -2.4; t <= 2.4; t += 0.08) pen.lineTo(at + wide * t, -0.12 - high * Math.exp(-t * t));
      pen.lineTo(at + wide * 2.4, 0.3);
      const body = pen.createLinearGradient(at - wide, -high, at + wide, -high * 0.6);
      body.addColorStop(0, css(ink.clone().lerp(new Color(light), 0.5)));
      body.addColorStop(0.42, css(ink));
      body.addColorStop(1, css(ink.clone().lerp(new Color(shade), 0.16)));
      pen.fillStyle = body;
      pen.fill();
      const mist = pen.createLinearGradient(0, -high * 0.75, 0, 0);
      mist.addColorStop(0, 'rgb(255 236 190 / 0)');
      mist.addColorStop(1, 'rgb(255 232 180 / 0.62)');
      pen.fillStyle = mist;
      pen.fill();
    }
  }

  // Two peaks side by side on the left, and the famous kind of round one on the right.
  mountain(pen, random, { x: -12.2, wide: 1.5, high: 1.42, lean: -0.1 }, inks, 0.3, haze);
  mountain(pen, random, { x: -10.5, wide: 1.35, high: 1.86, lean: 0.12 }, inks, 0.2, haze);
  mountain(pen, random, { x: 13.4, wide: 1.9, high: 1.25, lean: 0.2 }, inks, 0.34, haze);

  hotels(pen, random, -4.7, 4.9, inks);
  const green = leafInks(jungle, light, shade, 0.06, haze);
  woods(pen, random, -9.2, -4.1, (t) => 1.12 * Math.sin(Math.PI * Math.min(1, t * 1.05)) ** 0.8, 0.17, green);
  houses(pen, random, -6.6, 1.75, 0.98, inks);

  mountain(pen, random, { x: 6.6, wide: 1.62, high: 1.6, lean: 0.12 }, inks, 0.03, haze);
  woods(pen, random, 8.5, 12.4, (t) => 0.92 * Math.sin(Math.PI * t) ** 0.6, 0.17, green);
  woods(pen, random, 4.6, 9.2, (t) => 0.2 + 0.24 * Math.sin(Math.PI * t), 0.13, green);
  for (const [from, to] of [[-half, -11.4], [11.6, half]] as const) woods(pen, random, from, to, (t) => 0.42 + 0.2 * Math.sin(t * 14), 0.2, green);
  woods(pen, random, -11.6, -8.4, () => 0.26, 0.13, green);

  // The two stations of the cable car.
  for (const { x, y } of [STATIONS.low, STATIONS.high]) {
    pen.fillStyle = '#fff4dc';
    pen.fillRect(x - 0.15, -y + 0.015, 0.3, 0.1);
    pen.fillStyle = css(mix('#ff5a4a', light, 0.1));
    pen.fillRect(x - 0.18, -y - 0.02, 0.36, 0.045);
  }

  // A far beach all along the waterline, and light in the air above it.
  pen.fillStyle = css(mix('#ffeec2', light, 0.3));
  pen.beginPath();
  pen.moveTo(-half, 0.3);
  for (let x = -half; x <= half; x += 0.2) pen.lineTo(x, -0.045 - 0.018 * Math.sin(x * 1.7) - (Math.abs(x) < 5 ? 0.03 : 0));
  pen.lineTo(half, 0.3);
  pen.fill();
  pen.globalCompositeOperation = 'source-atop';
  const air = pen.createLinearGradient(0, -0.9, 0, 0);
  air.addColorStop(0, 'rgb(255 236 180 / 0)');
  air.addColorStop(1, 'rgb(255 232 176 / 0.34)');
  pen.fillStyle = air;
  pen.fillRect(-half, -0.9, BAY.width, 0.9);
  pen.globalCompositeOperation = 'source-over';
}
