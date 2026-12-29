import type { Vec3 } from '../types.ts';

/**
 * What an arena element does in play. One file each, in the list in index.ts, under the name of the file
 * in src/presentation/elements/ that draws it. Its places come from the arena, as they do for the drawing.
 */
export interface ElementRules {
  /** How big it is before it is turned or resized: along X, upwards and along Z. It stands on its place. */
  size: Vec3;
  /** Something to bump into and stand on. Otherwise things run and roll over it. */
  solid: boolean;
  /** The speed it gives along its own +X, once, each time a player or ball gets onto it. */
  boost?(): { player: number; ball: number };
}
