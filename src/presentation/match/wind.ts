import { type Camera, Group } from 'three';
import { cfg } from '../../content/config.ts';
import { behindBall } from '../effects/shared/behind_ball.ts';
import { createTrail } from './trail.ts';

type Place = { x: number; y: number; z: number };

/** One ribbon behind a runner: how far to the side and how high, after so many seconds. */
interface Ribbon { side: number; up: number }

/** The ways that wind can go. Each says where ribbon `i` of `of` is. A list: another one can turn up by itself. */
const WAYS = {
  /** Round and round her, like a stick of rock. */
  twist: (i: number, of: number, seconds: number): Ribbon => {
    const angle = seconds * 15 + (i / of) * Math.PI * 2;
    return { side: Math.cos(angle) * 0.5, up: 0.68 + Math.sin(angle) * 0.42 };
  },
  /** Straight lines, as behind a fast car. */
  lines: (i: number, of: number): Ribbon => ({ side: ((i / Math.max(1, of - 1)) - 0.5) * 0.95, up: 0.28 + ((i * 2) % 3) * 0.34 }),
  /** Up and down like a skipping rope. */
  waves: (i: number, of: number, seconds: number): Ribbon => ({ side: ((i / Math.max(1, of - 1)) - 0.5) * 0.7, up: 0.6 + Math.sin(seconds * 17 + i * 1.1) * 0.35 }),
};
export type WindWay = keyof typeof WAYS;
export const WIND_WAYS = Object.keys(WAYS) as WindWay[];

/** Ribbons of light that stream behind somebody for a moment. */
export function createWind(low: boolean) {
  const count = low ? 2 : 4;
  const ribbons = Array.from({ length: count }, () => {
    const trail = createTrail();
    behindBall(trail.object);
    return trail;
  });
  let blowing: { who: string; way: WindWay; colors: readonly string[]; age: number } | undefined;

  return {
    object: new Group().add(...ribbons.map(({ object }) => object)),
    get free() { return !blowing; },
    start(who: string, way: WindWay, colors: readonly string[]) {
      blowing = { who, way, colors, age: 0 };
    },
    /** `find` gives where somebody is, and which way they run, 1 long. */
    draw(find: (who: string) => { at: Place; way: { x: number; z: number } } | undefined, camera: Camera, seconds: number) {
      if (!blowing) return;
      const { trail, blowSeconds } = cfg('excitement.wind');
      blowing.age += seconds;
      const { who, way, colors, age } = blowing;
      const found = find(who);
      const glow = found && age < blowSeconds ? Math.min(1, age * 12, (blowSeconds - age) * 6) : 0;
      ribbons.forEach((ribbon, i) => {
        if (!found) return;
        const { side, up } = WAYS[way](i, count, age);
        const at = { x: found.at.x - found.way.z * side - found.way.x * 0.2, y: found.at.y + up, z: found.at.z + found.way.x * side - found.way.z * 0.2 };
        ribbon.draw(at, glow, colors[i % colors.length] ?? '#ffffff', camera, seconds, trail);
      });
      if (age > blowSeconds + trail.seconds || !found) {
        for (const { object } of ribbons) object.visible = false;
        blowing = undefined;
      }
    },
  };
}
