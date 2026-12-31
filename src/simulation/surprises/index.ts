import { goldenHoops } from './golden_hoops.ts';
import { present } from './present.ts';
import { rocket } from './rocket.ts';
import type { Surprise } from './rule.ts';
import { star } from './star.ts';

/** Every surprise there is, by id. */
export const surprises: Readonly<Record<string, Surprise>> = { star, 'golden-hoops': goldenHoops, present, rocket };

export const surpriseCalled = (id: string): Surprise | undefined => (Object.hasOwn(surprises, id) ? surprises[id] : undefined);
