/**
 * Makes something the first time it is asked for, and gives the same one after that. Every effect of a kind can
 * share a picture, and painting one in the middle of play stops the game for a moment. Freeing it is safe:
 * Three.js sends it to the graphics card again when it is next needed.
 */
export function once<T>(make: () => T): () => T {
  let made: { it: T } | undefined;
  return () => (made ??= { it: make() }).it;
}
