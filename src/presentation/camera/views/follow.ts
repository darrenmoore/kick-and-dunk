import type { View } from '../view.ts';
import { between } from './shared/between.ts';

/** Slides along with the ball, a little nearer than the whole pitch. */
export default { wants: (look) => ({ ...between(look), near: look.numbers.near }) } satisfies View;
