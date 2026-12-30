import type { Character } from '../../content/character.ts';
import { kitOf } from '../../presentation/characters/look.ts';
import { createPortraits } from '../../presentation/characters/portrait.ts';

const PIXELS = 224;
const drawn = new Map<string, { of: string; picture: string }>();
/** Her own player can look different each time, and so can the shirt of her team. */
const looksLike = (who: Character) => JSON.stringify([who, kitOf(who)]);

/** Head and shoulders of each of them, by id. Drawn once for as long as the page is open, about 60 ms each, so ask behind the wipe. */
export function facesOf(people: readonly Character[]): ReadonlyMap<string, string> {
  const missing = people.filter((who) => drawn.get(who.id)?.of !== looksLike(who));
  if (missing.length) {
    try {
      const portraits = createPortraits(PIXELS);
      for (const who of missing) drawn.set(who.id, { of: looksLike(who), picture: portraits.draw(who) });
      portraits.dispose();
    } catch (error) {
      // Their numbers do as well.
      console.warn('The faces would not come:', error);
    }
  }
  return new Map(people.flatMap(({ id }) => { const face = drawn.get(id); return face ? [[id, face.picture] as const] : []; }));
}
