import type { Arena } from '../../content/arena.ts';
import { savedArenas } from '../../content/arena_files.ts';
import type { Player } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { isOwnTeam, matchTypeIds, pitchSizeIds, rivalsOf, team, teamIds } from '../../content/lookup.ts';
import { isLevel, type Level } from '../../simulation/ai/numbers.ts';
import { peopleOf } from '../../content/squads.ts';
import { myPlayer } from '../my_player/kept.ts';
import { teamOfPerson } from '../my_player/team.ts';

/** Which match to play in Arcade, as plain words, so that it can be kept and handed on. */
export interface Choice {
  /** Hers, by id. Whoever has made a team always has that one, and without it one of teams.json is chosen: here, on the tour, in practice and on the title. Ask `herTeam()`. */
  team: string;
  /**
   * Who is steered by a person, by id: whoever is playing, or somebody of her team while there are no profiles. The second person is not in
   * here: `two.ts` knows them.
   */
  people: readonly string[];
  /** A team, an arena, how big its pitch is, a match type and a level, all by id. */
  against: string;
  place: string;
  size: string;
  kind: string;
  level: Level;
}

const KEY = 'kick-and-dunk.arcade';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Everybody saved for a team who can be steered, its star first. For her own team, ask `herPlayers()`. */
export function playersOf(of: string): Player[] {
  const { star } = team(team(of).mates ?? of);
  return peopleOf(of).filter((each) => each.role === 'player').sort((one, two) => Number(two.id === star) - Number(one.id === star));
}

/** Whom she can be when this team is hers: the player she made herself, if there is one, and then everybody on it. */
export const herPlayers = (of: string): Player[] => [myPlayer.inTeam(of) ?? [], playersOf(of)].flat();

/**
 * Everybody else who is saved for her team, as they come on when there are places for only some. Whoever could be taken for her, because
 * she began as them, comes last: she plays instead of them. With `friend`, so do those like the second person.
 */
export function matesOf(her: Player, friend?: Player): Player[] {
  const people = friend ? [her, friend] : [her];
  const isAlike = ({ name, number }: Player) => people.some((each) => name.toLowerCase() === each.name.toLowerCase() || number === each.number);
  return peopleOf(her.team).filter((each) => people.every(({ id }) => id !== each.id)).sort((one, two) => Number(isAlike(one)) - Number(isAlike(two)));
}

export const levels = (): Level[] => cfg('matchTypes.choices.difficulty').filter(isLevel);

/** Everything there is to choose from when this team is hers. All of it comes from the lists, so what is added there is here by itself. */
export const choices = (of: string): { team: string[]; people: Player[]; against: string[]; place: Arena[]; size: string[]; kind: string[]; level: Level[] } => ({
  team: teamIds(), people: herPlayers(of), against: rivalsOf(of), place: savedArenas(), size: pitchSizeIds(), kind: matchTypeIds(), level: levels(),
});
export type Choices = ReturnType<typeof choices>;

const has = (ids: readonly string[], id: unknown): id is string => typeof id === 'string' && ids.includes(id);

/** Whatever was saved, with everything that is broken or no longer exists put back to the usual. So it can always be played. */
export function repaired(saved: unknown): Choice {
  const { team: hers, people, against, place, size, kind, level } = isFields(saved) ? saved : {};
  // Before there was a team to choose, there was only somebody of the first one.
  const mine = teamOfPerson() ?? (has(teamIds(), hers) ? hers : teamIds().find((id) => Array.isArray(people) && playersOf(id).some((each) => each.id === people[0])) ?? teamIds()[0] ?? '');
  const all = choices(mine);
  const ids = all.people.map(({ id }) => id);
  const own = myPlayer.inTeam(mine)?.id;
  const known = own !== undefined ? [own] : Array.isArray(people) ? [...new Set(people.filter((id): id is string => has(ids, id)))] : [];
  const arenas = all.place.map(({ id }) => id);
  const usual = { place: cfg('arenas.default'), kind: cfg('matchTypes.default') };
  return {
    team: mine,
    people: (known.length ? known : ids).slice(0, 1),
    against: has(all.against, against) ? against : all.against[0] ?? mine,
    place: has(arenas, place) ? place : has(arenas, usual.place) ? usual.place : arenas[0] ?? '',
    size: has(all.size, size) ? size : cfg('arenas.usualSize'),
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
  function keep(choice: Partial<Choice>): void {
    const before = saved();
    // A team of somebody's own is kept with them. In here stays the one of whoever has none.
    const { team: of, ...rest } = choice;
    const shared = of !== undefined && isOwnTeam(of) ? (isFields(before) ? before.team : undefined) : of;
    known = shared === undefined ? rest : { ...rest, team: shared };
    try {
      store().setItem(KEY, JSON.stringify(known));
    } catch (error) {
      console.warn('What she chose could not be remembered:', error);
    }
  }

  return {
    now: (): Choice => repaired(saved()),
    /** Whether she has ever had a say in which team is hers. */
    knowsTeam(): boolean {
      const all = saved();
      return teamOfPerson() !== undefined || isFields(all) && has(teamIds(), all.team);
    },
    set: keep,
  };
}
export type KeptChoice = ReturnType<typeof createKeptChoice>;

export const keptChoice = createKeptChoice(() => localStorage);

/** Her team, everywhere in the game. */
export const herTeam = (kept: KeptChoice = keptChoice): string => kept.now().team;

/** Another team is hers. She becomes its star, and whoever she was going to play stays, unless the two cannot meet. */
export const withTeam = (choice: Choice, to: string): Choice => (to === choice.team ? choice : repaired({ ...choice, team: to, people: [] }));

/** Who she is, in every kind of match and on the title. None only when her team has nobody saved who can be steered. */
export function whoSheIs(kept: KeptChoice = keptChoice): Player | undefined {
  const all = herPlayers(herTeam(kept));
  const [mine] = kept.now().people;
  return all.find(({ id }) => id === mine) ?? all[0];
}

/** The reels of Surprise me. She stays who she is, the pitch stays as big, and it is never harder than she chose: only she decides those. */
export const REELS = ['against', 'place', 'kind'] as const;
export type Reel = (typeof REELS)[number];

/** Another team, place and kind of match than now, wherever there is another. `random` is from 0 to 1. */
export function surprise(choice: Choice, random: () => number, all: Choices = choices(choice.team)): Choice {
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
