import type { Random } from '../../../core/random.ts';

export interface FanPlace { x: number; z: number; size: number }

/** Give up after this many tries for each, so that settings that leave no room cannot go on for ever. */
const TRIES = 12;

/**
 * Where fans stand round somebody on 0,0: in rings, with the way to the camera left open and nobody nearer to it than `front`.
 * They are close together, but never in each other: two big ones are further apart than two small ones.
 */
export function fanPlaces(count: number, { near, apart, open, front, elbowRoom }: {
  near: number; apart: number; open: number; front: number; elbowRoom: number;
}, random: Random): FanPlace[] {
  const places: FanPlace[] = [];
  for (let i = 0; places.length < count && i < count * TRIES; i++) {
    const ring = Math.sqrt(near * near + (i * apart * apart) / Math.PI);
    const around = i * 2.39996;
    const [x, z] = [Math.sin(around) * ring * 1.35, Math.cos(around) * ring];
    const size = 0.85 + random() * 0.35;
    // Whoever has no room is left out. Moved to the side instead, they would stand in the next one.
    if (z > front || (z > 0.2 && Math.abs(x) < open)) continue;
    if (places.some((each) => Math.hypot(each.x - x, each.z - z) < (elbowRoom * (each.size + size)) / 2)) continue;
    places.push({ x, z, size });
  }
  return places;
}
