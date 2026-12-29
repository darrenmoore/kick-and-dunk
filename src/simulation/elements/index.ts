import { barrier } from './barrier.ts';
import { boostPad } from './boost-pad.ts';
import type { ElementRules } from './rules.ts';

// A plain list, because import.meta.glob does not exist in Node, where matches run without a screen.
export const elementRules: Readonly<Record<string, ElementRules>> = {
  barrier,
  'boost-pad': boostPad,
};
