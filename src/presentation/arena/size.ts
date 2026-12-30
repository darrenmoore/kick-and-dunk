import type { Arena, Item } from '../../content/arena.ts';
import { cfg } from '../../content/config.ts';
import { pitchSize } from '../../content/lookup.ts';
import { cameraForWholePitch } from './camera.ts';

const inSteps = (value: number, step: number) => Math.round(value / step) * step;

/**
 * The same arena with a pitch of another size: the camera sees all of it, and what stands beside it moves along. Goals, hoops, players and the
 * ball stay as they are. The usual size is the arena itself, so nothing about it changes.
 */
export function arenaOfSize(arena: Arena, size: string = cfg('arenas.usualSize')): Arena {
  const { times } = pitchSize(size);
  if (times === 1) return arena;
  const { length, width } = cfg('arenas.limits');
  const pitch = { ...arena.pitch, length: inSteps(arena.pitch.length * times, length.step), width: inSteps(arena.pitch.width * times, width.step) };
  const [long, deep] = [pitch.length / arena.pitch.length, pitch.width / arena.pitch.width];
  // Scenery counts from the far edge of the pitch. Behind it is as deep as ever, and only what stands beside the pitch goes further along it.
  const scenery = (item: Item): Item => ({ ...item, places: item.places.map((place) => ({ ...place, x: place.x * long, z: place.z > 0 ? place.z * deep : place.z })) });
  const elements = (item: Item): Item => ({ ...item, places: item.places.map((place) => ({ ...place, x: place.x * long, z: place.z * deep })) });
  const other = { ...arena, pitch, scenery: arena.scenery.map(scenery), elements: arena.elements.map(elements) };
  return { ...other, camera: cameraForWholePitch(other) };
}
