import type { View } from '../view.ts';
import { between } from './shared/between.ts';

/** Down among the players, with her in the middle more than the ball. All that is different is in camera.json. */
export default { wants: (look) => ({ ...between(look), near: look.numbers.near }) } satisfies View;
