import type { Moment } from '../moment.ts';
import { missed } from './missed.ts';
import { nicked } from './nicked.ts';
import { past } from './past.ts';
import { through } from './through.ts';
import { turn } from './turn.ts';
import { weaving } from './weaving.ts';

/**
 * Everything worth noticing. A plain list, because import.meta.glob does not exist in Node. Weaving comes last: it is made
 * of the others.
 */
export const moments: readonly Moment[] = [past, missed, turn, nicked, through, weaving];
