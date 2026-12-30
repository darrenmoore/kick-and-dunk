import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { extraParts, wear, WORN_PLACES } from './extras.ts';
import { hairStyles } from './hair.ts';

/** For each place where something can be worn, so about three things at a time. */
const WORN_CHANCE = 0.5;

function pick<T>(from: readonly T[], fallback: T): T {
  return from[Math.floor(Math.random() * from.length)] ?? fallback;
}

function between({ min, max, step }: { min: number; max: number; step: number }): number {
  const steps = Math.round((max - min) / step);
  return Number((min + Math.round(Math.random() * steps) * step).toFixed(2));
}

/** Somebody quite different in the same body: their name, number, team and position stay. */
export function dressUp(character: Character): Character {
  const swatches = cfg('characters.swatches');
  const extras = WORN_PLACES.reduce<string[]>((worn, place) => {
    if (Math.random() > WORN_CHANCE) return worn;
    return wear(worn, pick(Object.keys(extraParts).filter((id) => extraParts[id]?.worn === place), ''));
  }, []);
  return {
    ...character,
    hair: { style: pick(Object.keys(hairStyles), character.hair.style), ...pick([...swatches.hair.map((color) => ({ color })), ...swatches.hairMixes.map(({ color, more }) => ({ color, more: [...more] }))], character.hair) },
    skin: pick(swatches.skin, character.skin),
    extras,
  };
}

/** A new look for the same person, body and number too: their name, team and position stay. */
export function surprise(character: Character): Character {
  const limits = cfg('characters.limits');
  return {
    ...dressUp(character),
    number: between(limits.number),
    body: {
      height: between(limits.height),
      build: between(limits.build),
      headSize: between(limits.headSize),
    },
  };
}
