import { cfg } from '../../content/config.ts';
import type { ElementRules } from './rules.ts';

export const boostPad: ElementRules = {
  size: { x: 1.5, y: 0.05, z: 1.2 },
  solid: false,
  boost: () => cfg('game.elements.boostPad'),
};
