import { type Fields, ID, inOrder, isChanged, isFields, type Part, PARTS, type Things } from './person.ts';
import { isSame, type Known, type People } from './together.ts';

export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEYS = {
  player: 'kick-and-dunk.my-player',
  campaign: 'kick-and-dunk.campaign',
  training: 'kick-and-dunk.training',
  who: 'kick-and-dunk.profiles',
  /** What was last agreed with the server, by person. */
  known: 'kick-and-dunk.copies',
} as const satisfies Record<Part | 'who' | 'known', string>;
const NAMES = [...PARTS, 'who', 'known'] as const;
const THEIRS = [...PARTS, 'who'] as const;
const BEFORE = 'kick-and-dunk.before-copies';

/** What the browser keeps, as it is written there. */
export type Texts = Readonly<Record<keyof typeof KEYS, string | null>>;

export const readTexts = (store: Store): Texts => ({
  player: store.getItem(KEYS.player), campaign: store.getItem(KEYS.campaign), training: store.getItem(KEYS.training),
  who: store.getItem(KEYS.who), known: store.getItem(KEYS.known),
});
/** Which of the game's own texts has this key. */
export const nameOf = (key: string | null): (typeof THEIRS)[number] | undefined => THEIRS.find((name) => KEYS[name] === key);
export const isSameTexts = (one: Texts, two: Texts): boolean => THEIRS.every((name) => one[name] === two[name]);

function parse(text: string | null): Fields | undefined {
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    return isFields(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
const ids = (value: unknown): string[] => (Array.isArray(value) ? value.filter((each): each is string => typeof each === 'string') : []);
export const lastIn = ({ who }: Texts): string[] => ids(parse(who)?.last);
const goneIn = ({ who }: Texts): string[] => ids(parse(who)?.gone);
/** As the game itself reads it: whoever is not on the list is not gone, also without a list. */
export const asRead = (texts: Texts): Texts => ({ ...texts, who: JSON.stringify({ gone: goneIn(texts) }) });

export function peopleIn(texts: Texts): Map<string, Things> {
  const people = new Map<string, Things>();
  for (const part of PARTS) {
    for (const [id, value] of Object.entries(parse(texts[part]) ?? {})) if (ID.test(id) && isFields(value)) people.set(id, { ...people.get(id), [part]: value });
  }
  const gone = parse(texts.who)?.gone;
  if (Array.isArray(gone)) for (const things of people.values()) things.gone = false;
  for (const id of goneIn(texts)) {
    const things = people.get(id);
    if (things) things.gone = true;
  }
  return people;
}

const isKnown = (value: unknown): value is Known => isFields(value) && (value.born === undefined || typeof value.born === 'string') && Number.isSafeInteger(value.save) && isFields(value.things) && isChanged(value.changed);
export const knownIn = (texts: Texts): Map<string, Known> =>
  new Map(Object.entries(parse(texts.known) ?? {}).filter((each): each is [string, Known] => ID.test(each[0]) && isKnown(each[1])));

/** Every id that somebody has or has had here, and those with a player of their own. */
export function idsIn(store: Store): { all: string[]; players: string[] } {
  const texts = readTexts(store);
  const people = peopleIn(texts);
  return { all: [...people.keys(), ...lastIn(texts), ...goneIn(texts), ...knownIn(texts).keys()], players: [...people].flatMap(([id, { player }]) => (player ? [id] : [])) };
}

/** The same texts with these people in them. What has not changed stays exactly as it was. */
export function withPeople(texts: Texts, people: People, known: ReadonlyMap<string, Known>, last: readonly string[] = lastIn(texts)): Texts {
  const next: Record<keyof Texts, string | null> = { ...texts };
  for (const part of PARTS) {
    const all = new Map(Object.entries(parse(texts[part]) ?? {}));
    let isOther = false;
    for (const [id, things] of people) {
      const [before, after] = [all.get(id), things[part]];
      if (after ? isSame(before, after) : !isFields(before)) continue;
      isOther = true;
      if (after) all.set(id, after);
      // They have another id now, and this is somebody else.
      else all.delete(id);
    }
    // In the order in which they came, because their colours go by that.
    if (isOther) next[part] = JSON.stringify(Object.fromEntries([...all].sort(([one], [two]) => inOrder(one, two))));
  }
  const before = goneIn(texts);
  const gone = [...before.filter((id) => people.get(id)?.gone !== false), ...[...people].flatMap(([id, things]) => (things.gone && !before.includes(id) ? [id] : []))];
  if (!isSame(gone, before) || !isSame(last, lastIn(texts))) next.who = JSON.stringify({ ...parse(texts.who), last, gone });
  if (!isSame([...known], [...knownIn(texts)])) next.known = JSON.stringify(Object.fromEntries(known));
  return next;
}

/** Everything as it was before the server ever changed something here. Only the first time, and nothing ever reads it but a grown-up. */
export function keepBefore(store: Store): void {
  if (store.getItem(BEFORE) !== null) return;
  const texts = readTexts(store);
  store.setItem(BEFORE, JSON.stringify(Object.fromEntries(THEIRS.map((name) => [KEYS[name], texts[name]]))));
}

/** All of it or nothing, because somebody whose things are half under one id and half under another has lost them. */
export function writeTexts(store: Store, to: Texts, now: number): void {
  const from = readTexts(store);
  const others = NAMES.filter((name) => to[name] !== null && to[name] !== from[name]);
  for (const name of others) {
    const text = from[name];
    if (text !== null && !parse(text)) store.setItem(`${KEYS[name]}.broken-${now}`, text);
  }
  try {
    for (const name of others) store.setItem(KEYS[name], to[name] ?? '{}');
  } catch (error) {
    for (const name of others) store.removeItem(KEYS[name]);
    for (const name of others) {
      const text = from[name];
      if (text !== null) store.setItem(KEYS[name], text);
    }
    throw error;
  }
}
