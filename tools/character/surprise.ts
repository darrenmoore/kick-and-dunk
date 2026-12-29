import type { Character } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { extraParts } from '../../src/presentation/characters/extras.ts';
import { hairStyles } from '../../src/presentation/characters/hair.ts';

/** About three at a time. */
const EXTRA_CHANCE = 0.2;

function pick<T>(from: readonly T[], fallback: T): T {
  return from[Math.floor(Math.random() * from.length)] ?? fallback;
}

function between({ min, max, step }: { min: number; max: number; step: number }): number {
  const steps = Math.round((max - min) / step);
  return Number((min + Math.round(Math.random() * steps) * step).toFixed(2));
}

/** A new look for the same person: their name, team and position stay. */
export function surprise(character: Character): Character {
  const limits = cfg('characters.limits');
  const swatches = cfg('characters.swatches');
  return {
    ...character,
    number: between(limits.number),
    hair: {
      style: pick(Object.keys(hairStyles), character.hair.style),
      color: pick(swatches.hair, character.hair.color),
    },
    skin: pick(swatches.skin, character.skin),
    extras: Object.keys(extraParts).filter(() => Math.random() < EXTRA_CHANCE),
    body: {
      height: between(limits.height),
      build: between(limits.build),
      headSize: between(limits.headSize),
    },
  };
}
