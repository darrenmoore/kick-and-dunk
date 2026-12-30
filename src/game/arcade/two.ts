import type { TwoPeople } from '../setup.ts';

/** For as long as the page is open: the next day Arcade asks again how many play. */
let now: TwoPeople | undefined;
let last: TwoPeople = 'against';
let many: 1 | 2 = 1;
export const twoNow = (): TwoPeople | undefined => now;
export const setTwo = (to: TwoPeople | undefined): void => {
  now = to;
  last = to ?? last;
  many = to ? 2 : 1;
};
/** The Campaign and Practice are for one person, so Settings and Controls must not show two there. Arcade still knows how many it was. */
export const playAlone = (): void => { now = undefined; };
/** How many played in Arcade the last time. */
export const howManyLast = (): 1 | 2 => many;
/** How two people play if they do not say: as last time. */
export const wayNow = (): TwoPeople => last;

/** `short` is for a card where there is room for one word. */
export const WAYS: readonly { id: TwoPeople; name: string; short: string; words: string }[] = [
  { id: 'against', name: 'Against each other', short: 'Against', words: 'Who is the best?' },
  { id: 'together', name: 'Together', short: 'Together', words: 'You two against the computer' },
];
