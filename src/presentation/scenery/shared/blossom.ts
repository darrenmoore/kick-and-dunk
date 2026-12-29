import type { Color } from 'three';
import { css, mix } from './build.ts';

/** Seconds from one gust of wind to the next, and until the first. */
const GUST_EVERY = 12;
const FIRST_GUST = 7;

/** Shader code: seconds since the last gust began, for something that notices it `late` seconds after the middle of the garden. */
export const sinceGust = (late: string): string => `mod(time + ${(GUST_EVERY - FIRST_GUST).toFixed(1)} - (${late}), ${GUST_EVERY.toFixed(1)})`;

/**
 * Shader code: how hard the wind blows at `x` just now, from 0 to 1. A gust goes through the garden from left to right, and as
 * every piece asks here with its own `time`, trees, lanterns, carp and petals all lean when it reaches them.
 */
export const gustAt = (x: string): string => {
  const since = sinceGust(`0.09 * (${x})`);
  return `(smoothstep(0.0, 0.9, ${since}) * (1.0 - smoothstep(1.7, 3.4, ${since})))`;
};

type Pen = CanvasRenderingContext2D;
type Random = (min: number, max: number) => number;

/** What is solid is drawn nearest first, so that what it hides is never worked out. Lower goes first, and the floor is 40. */
export const NEAREST_FIRST = { trees: 10, tower: 12, garden: 14, hills: 16, train: 18, farHills: 20 } as const;

export interface BlossomInks { shade: Color; main: Color; light: Color }

/** From one colour: cooler and deeper underneath, nearly white where the sun is. */
export const blossomInks = (blossom: string): BlossomInks => ({
  shade: mix(blossom, '#8a3f9c', 0.42),
  main: mix(blossom, '#ffffff', 0.05),
  light: mix(blossom, '#ffffff', 0.72),
});

const round = (pen: Pen, x: number, y: number, radius: number) => {
  pen.beginPath();
  pen.arc(x, y, radius, 0, Math.PI * 2);
  pen.fill();
};

/** One ball of flowers or leaves, dabbed on like a painter would: dark first, then lighter towards the sun, top left. */
export function puff(pen: Pen, random: Random, x: number, y: number, radius: number, inks: BlossomInks, dabs = 70): void {
  pen.fillStyle = css(inks.shade);
  round(pen, x, y, radius * 0.86);
  const shades = [css(inks.shade), css(inks.shade.clone().lerp(inks.main, 0.6)), css(inks.main), css(inks.main.clone().lerp(inks.light, 0.55)), css(inks.light)];
  for (let i = 0; i < dabs; i++) {
    const angle = random(0, Math.PI * 2);
    const out = Math.sqrt(random(0, 1));
    const [across, down] = [Math.cos(angle) * out, Math.sin(angle) * out];
    const lit = 0.5 - down * 0.42 - across * 0.24 + random(-0.2, 0.2);
    pen.fillStyle = shades[Math.max(0, Math.min(4, Math.floor(lit * 5)))] ?? shades[2] ?? '#ffffff';
    round(pen, x + across * radius, y + down * radius * 0.9, radius * random(0.09, 0.2));
  }
}

/** A flower with five notched petals, as they are printed on lanterns and fans. */
export function flower(pen: Pen, x: number, y: number, radius: number, ink: string, middle: string): void {
  pen.save();
  pen.translate(x, y);
  pen.fillStyle = ink;
  for (let i = 0; i < 5; i++) {
    pen.save();
    pen.rotate((i / 5) * Math.PI * 2);
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.bezierCurveTo(-radius * 0.55, -radius * 0.35, -radius * 0.42, -radius * 0.95, -radius * 0.16, -radius);
    pen.lineTo(0, -radius * 0.84);
    pen.lineTo(radius * 0.16, -radius);
    pen.bezierCurveTo(radius * 0.42, -radius * 0.95, radius * 0.55, -radius * 0.35, 0, 0);
    pen.fill();
    pen.restore();
  }
  pen.fillStyle = middle;
  round(pen, 0, 0, radius * 0.17);
  pen.restore();
}
