import type { BufferGeometry } from 'three';

/**
 * How a place on the tour is drawn. One file each in places/, with the place as its default export; a country file asks for it by name in
 * its `flag`.
 */
export interface PlaceLook {
  /** The colour of its stamp and its name. */
  color: string;
  /** The flag, as the inside of an SVG 60 by 40. */
  flag: string;
  /** What it is famous for, as the inside of an SVG 100 by 100 with 0,0 in the middle. Also seen as a dark shape, before she has been there. */
  picture: string;
  /** The same as a toy on the globe: standing on y 0, looking towards +Z, about 1.6 high. All in one piece, painted. */
  build(): BufferGeometry;
}

// Every file is found by itself, so adding one means adding a file.
export const places: Readonly<Record<string, PlaceLook>> = Object.fromEntries(
  Object.entries(import.meta.glob<PlaceLook>('./places/*.ts', { eager: true, import: 'default' }))
    .map(([path, place]) => [path.replace(/^.*\/|\.ts$/g, ''), place]),
);

export function placeCalled(name: string): PlaceLook {
  const found = Object.hasOwn(places, name) ? places[name] : undefined;
  if (!found) throw new Error(`There is no place drawn called "${name}"`);
  return found;
}
