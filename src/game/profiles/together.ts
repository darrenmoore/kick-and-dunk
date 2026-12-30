import { STARS } from '../training/turns.ts';
import { type Changed, type Fields, inOrder, isFields, nextId, type Part, PARTS, type Person, type Things } from './person.ts';

/** What this browser and the server last agreed on about somebody. */
export interface Known {
  /** As in their file. */
  born?: string;
  save: number;
  things: Things;
  /** The server may not have them: the first save got no answer yet, or their file is gone. */
  isUnsure?: boolean;
  /** When it last changed here. */
  changed: Changed;
}
export type People = ReadonlyMap<string, Things>;

const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : []);
const stars = (value: unknown) => Object.entries(isFields(value) ? value : {}).filter((each): each is [string, number] => Number.isInteger(each[1]) && Number(each[1]) > 0 && Number(each[1]) <= STARS);

const everything = (here: unknown, there: unknown): string[] => [...new Set([...names(there), ...names(here)])];
function most(here: unknown, there: unknown): Record<string, number> {
  const best = new Map(stars(there));
  for (const [lesson, count] of stars(here)) best.set(lesson, Math.max(count, best.get(lesson) ?? 0));
  return Object.fromEntries(best);
}
/** What is earned is never lost, so here both sides count. Of everything else there can be only one. */
const EARNED = new Map<string, (here: unknown, there: unknown) => unknown>([
  ['stamps', everything], ['gold', everything], ['moves', everything], ['toLearn', everything], ['stars', most],
  ['asked', (here, there) => here === true || there === true],
]);

/** The same, in whatever order its fields are. */
const textOf = (value: unknown) => JSON.stringify(value, (_, each: unknown) => (isFields(each) ? Object.fromEntries(Object.entries(each).sort(([one], [two]) => (one < two ? -1 : 1))) : each));
export const isSame = (one: unknown, two: unknown): boolean => textOf(one) === textOf(two);
export const thingsOf = ({ player, campaign, training, gone = false }: Things): Things => ({ player, campaign, training, gone });
export const hasSame = (one: Things, two: Things): boolean => isSame(thingsOf(one), thingsOf(two));

/** Whichever side changed it since `before`, and the newer one when both did. */
function onlyOne<T>(here: T | undefined, there: T | undefined, before: unknown, isHereNewer: boolean): T | undefined {
  if (here === undefined || there === undefined) return here ?? there;
  if (isSame(here, before)) return there;
  if (isSame(there, before)) return here;
  return isHereNewer ? here : there;
}

/** Two versions of one person put together. `before` is what both of them started from. */
export function together(here: Things, there: Things, before: Things, isHereNewer: (part: Part | 'gone') => boolean): Things {
  const made: Things = {};
  for (const part of PARTS) {
    const [one, two] = [here[part], there[part]];
    if (!one || !two) {
      made[part] = one ?? two;
      continue;
    }
    made[part] = Object.fromEntries([...new Set([...Object.keys(two), ...Object.keys(one)])].map((key) => {
      const earned = EARNED.get(key);
      return [key, earned ? earned(one[key], two[key]) : onlyOne(one[key], two[key], before[part]?.[key], isHereNewer(part))];
    }));
  }
  made.gone = onlyOne(here.gone, there.gone, before.gone, isHereNewer('gone'));
  return made;
}

/** With whatever went missing here since the last time. */
export const whole = (here: Things, known: Known | undefined): Things => (known ? together(here, known.things, known.things, () => true) : here);

/** Two people with one id. */
export const isSomebodyElse = (here: Things | undefined, there: Person, known: Known | undefined): boolean =>
  here?.player !== undefined && there.player !== undefined && known?.born !== there.born && !hasSame(here, there);

/** What somebody has once the server's copy of them has been put together with what is here. */
export function agree(here: Things, them: Person, known: Known | undefined): { things: Things; known: Known } {
  const mine = known?.born && them.born && known.born !== them.born ? undefined : known;
  // A lower number is an old file that was put back, so what it says differently is not news.
  const before = mine && them.save >= mine.save ? mine.things : {};
  // A grown-up may have taken out the whole line with `gone`.
  const theirs = thingsOf(them);
  const things = together(here, theirs, before, (part) => (mine?.changed[part] ?? 0) >= (them.changed[part] ?? 0));
  const changed: Changed = { ...them.changed };
  for (const part of [...PARTS, 'gone'] as const) {
    const when = Math.max(mine?.changed[part] ?? 0, them.changed[part] ?? 0);
    if (when) changed[part] = when;
  }
  return { things, known: { born: them.born ?? mine?.born, save: them.save, things: theirs, changed } };
}

const isShown = (things: Things | undefined): boolean => things?.player !== undefined && !things.gone;
const howMuch = ({ campaign, training }: Things): number =>
  [campaign?.stamps, campaign?.gold, campaign?.moves].flatMap(names).length + stars(training?.stars).reduce((sum, [, count]) => sum + count, 0);

/**
 * Everybody here and everybody on the server, when the game opens. Two different people with one id both stay: the one from here gets a new id. That
 * is only possible while nothing has read their things yet, in any tab (`mayMove`). Until then neither of them is touched. Without an answer from the
 * server there is no `there`.
 */
export function meet({ here, there, known, last, ever, most: atMost, mayMove, now }: {
  here: People; there: ReadonlyMap<string, Person> | undefined; known: ReadonlyMap<string, Known>; last: readonly string[];
  /** Every id there has been here, also of somebody with nothing left. */
  ever: readonly string[]; most: number; mayMove: boolean; now: number;
}): { people: Map<string, Things>; known: Map<string, Known>; last: string[] } {
  const people = new Map(here);
  const agreed = new Map(known);
  if (!there) return { people, known: agreed, last: [...last] };

  // Their file was broken or is gone, so they are sent again.
  for (const [id, before] of known) if (!there.has(id)) agreed.set(id, { ...before, isUnsure: true });
  const moved = new Map<string, string>();
  for (const id of [...there.keys()].sort(inOrder)) {
    const [mine, them] = [here.get(id), there.get(id)];
    if (!them) continue;
    const isOther = mine && isSomebodyElse(mine, them, known.get(id));
    if (isOther && !mayMove) continue;
    if (isOther) {
      const own = nextId([...people.keys(), ...there.keys(), ...ever]);
      people.set(own, mine);
      moved.set(id, own);
      agreed.delete(id);
    }
    const met = agree(isOther ? {} : mine ?? {}, them, agreed.get(id));
    people.set(id, met.things);
    agreed.set(id, met.known);
  }

  // Before there were profiles nobody was chosen, and then `one` is who plays here.
  const playing = last.length || !here.get('one')?.player ? last : ['one'];
  const lastNow = playing.map((id) => moved.get(id) ?? id);
  const shown = [...people].filter(([, things]) => isShown(things));
  // Whoever has the least goes first. Nothing is deleted, and a grown-up can bring them back.
  const extra = shown.filter(([id]) => !lastNow.includes(id)).reverse().sort(([, one], [, two]) => howMuch(one) - howMuch(two)).slice(0, Math.max(0, shown.length - atMost));
  for (const [id, things] of extra) {
    people.set(id, { ...things, gone: true });
    const before = agreed.get(id);
    if (before) agreed.set(id, { ...before, changed: { ...before.changed, gone: now } });
  }
  // Without this the first one would play, also when they have been taken away.
  const [someone] = [...people].filter(([, things]) => isShown(things));
  const first = people.get('one');
  if (someone && (!first || first.gone) && !lastNow.some((id) => isShown(people.get(id)))) return { people, known: agreed, last: [someone[0]] };
  return { people, known: agreed, last: lastNow };
}
