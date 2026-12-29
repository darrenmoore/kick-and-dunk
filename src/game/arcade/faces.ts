import type { Character } from '../../content/character.ts';
import { createPortraits } from '../../presentation/characters/portrait.ts';

const PIXELS = 224;
const faces = new Map<string, string>();

/** Head and shoulders of each of them, by id. Drawn once for as long as the page is open, about 60 ms each, so ask behind the wipe. */
export function facesOf(people: readonly Character[]): ReadonlyMap<string, string> {
  const missing = people.filter(({ id }) => !faces.has(id));
  if (missing.length) {
    try {
      const portraits = createPortraits(PIXELS);
      for (const who of missing) faces.set(who.id, portraits.draw(who));
      portraits.dispose();
    } catch (error) {
      // Their numbers do as well.
      console.warn('The faces would not come:', error);
    }
  }
  return faces;
}
