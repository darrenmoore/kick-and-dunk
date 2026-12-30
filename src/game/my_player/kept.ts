import { cfg } from '../../content/config.ts';
import { numberOf } from '../profiles/person.ts';
import { who as playing } from '../profiles/who.ts';
import { type Character, newCharacter, parseCharacter, type Player } from '../../content/character.ts';

/** What she decides about her own player. The rest is worked out: the team is hers, and they are always somebody who can be steered. */
export type MyLook = Pick<Character, 'name' | 'number' | 'hair' | 'skin' | 'extras' | 'body'>;
const FIELDS = ['name', 'number', 'hair', 'skin', 'extras', 'body'] as const satisfies readonly (keyof MyLook)[];

/** The team of somebody who plays: what it is called, and the ids of its badge and its colour in profiles.json. */
export interface Club { name: string; badge: string; color: string }

export const badgeIds = (): string[] => cfg('profiles.badges').map(({ id }) => id);
type ColorId = keyof ReturnType<typeof cfg<'profiles.teamColors'>>;
export const colorIds = () => Object.keys(cfg('profiles.teamColors')) as ColorId[];
export const isColorId = (id: unknown): id is ColorId => typeof id === 'string' && Object.hasOwn(cfg('profiles.teamColors'), id);

const KEY = 'kick-and-dunk.my-player';
/** Where the team was before everybody had one of their own: see arcade/choice.ts. */
const SHARED = 'kick-and-dunk.arcade';
const OWN = 'own-';
/** Whose own player this is, by profile. Nobody's if it is one of the saved ones. */
export const ownerOf = (player: string): string | undefined => (player.startsWith(OWN) ? player.slice(OWN.length) : undefined);

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

export const lookFrom = ({ name, number, hair, skin, extras, body }: Character): MyLook => ({ name, number, hair, skin, extras, body });

/** Whatever is broken is as on a new player, one thing at a time, so that she always has somebody who can play and loses as little as possible. */
function read(saved: Fields): MyLook {
  let good = newCharacter();
  for (const field of FIELDS) {
    try {
      good = parseCharacter({ ...good, [field]: saved[field] });
    } catch (error) {
      console.warn('Something about her player would not load:', error);
    }
  }
  return lookFrom(good);
}

/** As in football: Sky's team is Sky FC. */
export function usualTeamName(player: string): string {
  const name = `${player} FC`;
  return name.length <= cfg('characters.limits.nameLength') ? name : player;
}

/** Remembers what everybody's own player looks like, each in a place of their own. `who` says whose is meant now. */
export function createMyPlayer(store: () => Store, who: () => string = () => 'one') {
  // Without a store, or with one that is full, it is remembered until the page is closed.
  let known: Fields | undefined;

  function everybody(): Fields {
    if (known) return known;
    try {
      const saved: unknown = JSON.parse(store().getItem(KEY) ?? '{}');
      known = isFields(saved) ? saved : {};
    } catch {
      known = {};
    }
    return known;
  }
  /** No saved player is called this. */
  const idOf = (person: string) => `${OWN}${person}`;
  const of = (person: string): MyLook | undefined => {
    const saved = Object.hasOwn(everybody(), person) ? everybody()[person] : undefined;
    return isFields(saved) ? read(saved) : undefined;
  };
  /** Whatever was the team of everybody here, for whoever was first. The others have different ones, so that two of them can be told apart. */
  function usualClub(person: string, name: string): Club {
    let shared: unknown;
    try {
      const saved: unknown = JSON.parse(store().getItem(SHARED) ?? '{}');
      shared = numberOf(person) === 1 && isFields(saved) ? saved.team : undefined;
    } catch {
      // Then it is as for anybody else.
    }
    const [i, colors, badges] = [Math.max(0, numberOf(person) - 1), colorIds(), badgeIds()];
    const color = colors.find((id) => cfg('profiles.teamColors')[id].mates === shared) ?? colors[i % colors.length] ?? 'blue';
    const badge = Object.entries(cfg('teams')).find(([id]) => id === shared)?.[1].badge ?? badges[i % badges.length] ?? 'star';
    return { name: usualTeamName(name), badge, color };
  }
  /** What is missing or broken is as if they had never said it. */
  function clubOf(person: string): Club | undefined {
    const look = of(person);
    const saved = everybody()[person];
    if (!look || !isFields(saved)) return undefined;
    const usual = usualClub(person, look.name);
    const { name, badge, color } = isFields(saved.club) ? saved.club : {};
    return {
      name: typeof name === 'string' && name.trim() ? name.trim().slice(0, cfg('characters.limits.nameLength')) : usual.name,
      badge: typeof badge === 'string' && badgeIds().includes(badge) ? badge : usual.badge,
      color: isColorId(color) ? color : usual.color,
    };
  }
  function write(person: string, to: Fields): void {
    known = { ...everybody(), [person]: to };
    try {
      store().setItem(KEY, JSON.stringify(known));
    } catch (error) {
      console.warn('Her player could not be remembered:', error);
    }
  }

  const savedClub = (person: string): Fields => {
    const saved = everybody()[person];
    return isFields(saved) && isFields(saved.club) ? { club: saved.club } : {};
  };
  const keepFor = (person: string, look: MyLook): void => write(person, { ...look, ...savedClub(person) });

  return {
    /** Their team. Nobody's until they have a player, and then there always is one. */
    clubOf: (person: string = who()): Club | undefined => clubOf(person),
    keepClub(person: string, club: Club): void {
      const saved = everybody()[person];
      if (isFields(saved)) write(person, { ...saved, club });
    },
    /** As a player in a match. */
    get id() { return idOf(who()); },
    playerOf: (person: string = who()): { id: string; person: string } => ({ id: idOf(person), person }),
    /** Nobody until she has made one. */
    now: (): MyLook | undefined => of(who()),
    of,
    /** Everybody who has ever made one, in that order. */
    ids: (): string[] => Object.keys(everybody()).filter((person) => isFields(everybody()[person])),
    /** As somebody of this team, or nobody until they have made one. */
    inTeam(team: string, person: string = who()): Player | undefined {
      const look = of(person);
      return look && { version: 1, id: idOf(person), team, role: 'player', ...look };
    },
    keepFor,
    keep: (look: MyLook): void => keepFor(who(), look),
  };
}
export type MyPlayer = ReturnType<typeof createMyPlayer>;

export const myPlayer = createMyPlayer(() => localStorage, playing.now);
