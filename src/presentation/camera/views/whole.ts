import type { View } from '../view.ts';

/** The whole pitch, as the arena file has it. Nothing moves. */
export default { wants: () => ({ x: 0, z: 0, near: 1 }) } satisfies View;
