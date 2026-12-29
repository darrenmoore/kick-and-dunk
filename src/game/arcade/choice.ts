import type { Arena } from '../../content/arena.ts';
import { savedArenas } from '../../content/arena_files.ts';
import type { Character } from '../../content/character.ts';
import { savedCharacters } from '../../content/character_files.ts';
import { cfg } from '../../content/config.ts';
import { matchTypeIds, rivalsOf, team, teamIds } from '../../content/lookup.ts';
import { isLevel, type Level } from '../../simulation/ai/numbers.ts';

/** Which match to play in Arcade, as plain words, so that it can be kept and handed on. */
export interface Choice {
  /**
   * Who is steered by a person, by id. Hers first, and she is also the star of the campaign and the title.
   * 100: a second person cannot choose who they are yet: `planGame()` picks for them. So `arcade.people` is 1, and more than that are left out.
   */
  people: readonly string[];
  /** A team, an arena, a match type and a level, all by id. */
  against: string;
  place: string;
  kind: string;
  level: Level;
}

const KEY = 'kick-and-dunk.arcade';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** The first team is hers, everywhere in the game. */
export const herTeam = (): string => teamIds()[0] ?? '';

/** Everybody on a team who can be steered, its star first. */
export function playersOf(of: string): Character[] {
  const { star } = team(of);
  return savedCharacters().filter((each) => each.team === of && each.role === 'player').sort((one, two) => Number(two.id === star) - Number(one.id === star));
}

export const levels = (): Level[] => cfg('matchTypes.choices.difficulty').filter(isLevel);

/** Everything there is to choose from. All of it comes from the lists, so what is added there is here by itself. */
export const choices = (): { people: Character[]; against: string[]; place: Arena[]; kind: string[]; level: Level[] } => ({
  people: playersOf(herTeam()), against: rivalsOf(herTeam()), place: savedArenas(), kind: matchTypeIds(), level: levels(),
});
export type Choices = ReturnType<typeof choices>;

const has = (ids: readonly string[], id: unknown): id is string => typeof id === 'string' && ids.includes(id);

/** Whatever was saved, with everything that is broken or no longer exists put back to the usual. So it can always be played. */
export function repaired(saved: unknown, all: Choices = choices()): Choice {
  const { people, against, place, kind, level } = isFields(saved) ? saved : {};
  const ids = all.people.map(({ id }) => id);
  const known = Array.isArray(people) ? [...new Set(people.filter((id): id is string => has(ids, id)))] : [];
  const arenas = all.place.map(({ id }) => id);
  const usual = { place: cfg('arenas.default'), kind: cfg('matchTypes.default') };
  return {
    people: (known.length ? known : ids).slice(0, cfg('arcade.people')),
    against: has(all.against, against) ? against : all.against[0] ?? herTeam(),
    place: has(arenas, place) ? place : has(arenas, usual.place) ? usual.place : arenas[0] ?? '',
    kind: has(all.kind, kind) ? kind : usual.kind,
    level: has(all.level, level) && isLevel(level) ? level : all.level[0] ?? 'easy',
  };
}

/** Remembers the last choice on this computer. Everything that knows where that is kept is in here. */
export function createKeptChoice(store: () => Store) {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: unknown;
  let isRead = false;

  function saved(): unknown {
    if (isRead) return known;
    isRead = true;
    try {
      known = JSON.parse(store().getItem(KEY) ?? '{}');
    } catch {
      known = {};
    }
    return known;
  }

  return {
    now: (all?: Choices): Choice => repaired(saved(), all),
    set(choice: Choice): void {
      isRead = true;
      known = choice;
      try {
        store().setItem(KEY, JSON.stringify(choice));
      } catch (error) {
        console.warn('What she chose could not be remembered:', error);
      }
    },
  };
}
export type KeptChoice = ReturnType<typeof createKeptChoice>;

export const keptChoice = createKeptChoice(() => localStorage);

/** Who she is, in every kind of match and on the title. None only when her team has nobody saved who can be steered. */
export function whoSheIs(kept: KeptChoice = keptChoice): Character | undefined {
  const all = playersOf(herTeam());
  const [mine] = kept.now().people;
  return all.find(({ id }) => id === mine) ?? all[0];
}

/** The reels of Surprise me. She stays who she is, and it is never harder than she chose: only she decides those two. */
export const REELS = ['against', 'place', 'kind'] as const;
export type Reel = (typeof REELS)[number];

/** Another team, place and kind of match than now, wherever there is another. `random` is from 0 to 1. */
export function surprise(choice: Choice, random: () => number, all: Choices = choices()): Choice {
  const other = (ids: readonly string[], now: string) => {
    const others = ids.filter((id) => id !== now);
    return others[Math.floor(random() * others.length)] ?? now;
  };
  return {
    ...choice,
    against: other(all.against, choice.against),
    place: other(all.place.map(({ id }) => id), choice.place),
    kind: other(all.kind, choice.kind),
  };
}
