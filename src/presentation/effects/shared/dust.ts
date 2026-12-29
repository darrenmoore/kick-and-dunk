import { Color } from 'three';
import type { Random } from '../../../core/random.ts';
import { vivid } from './sparks.ts';

const PALE = new Color('#fff3dc');
const DARKER = new Color('#e9cfa6');

/** Dust that has caught a little of somebody's colour. `tint` is how much of it, from 0 to 1. */
export function dustColor(into: Color, color: string, tint: number, random: Random): Color {
  return into.copy(PALE).lerp(DARKER, random() * 0.8).lerp(vivid(color), random() < 0.45 ? tint : 0);
}
