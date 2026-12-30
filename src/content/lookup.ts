import { cfg } from './config.ts';
import type { Move } from './moves.ts';

// Teams, match types and control presets are picked by an id that is only known while playing, so it
// cannot be part of a cfg() path. An unknown id is an error here rather than undefined later.
function pick<T>(what: string, table: Readonly<Record<string, T>>, id: string): T {
  const found = Object.hasOwn(table, id) ? table[id] : undefined;
  if (found === undefined) throw new Error(`Unknown ${what} "${id}"`);
  return found;
}

interface Kit { readonly shirt: string; readonly shorts: string; readonly socks: string; readonly trim: string; readonly number: string; readonly shoes: string }
export interface Team {
  readonly label: string;
  readonly badge: string;
  readonly star: string;
  readonly looksLike: readonly string[];
  readonly glow?: string;
  readonly end?: string;
  readonly player: Kit;
  readonly keeper: Kit;
  /** Only a team that somebody made: which of the ones in teams.json its other players come from. */
  readonly mates?: string;
}

/** Teams that people made, by id. They are not in `teamIds()`, which are the ones to play against. */
const own = new Map<string, Team>();
/** From now on `team()` knows it, also when it was there already and looks different now. */
export const enrol = (id: string, made: Team): string => {
  if (Object.hasOwn(cfg('teams'), id)) throw new Error(`There is a team "${id}" already`);
  own.set(id, made);
  return id;
};
export const isOwnTeam = (id: string): boolean => own.has(id);

export const teamIds = (): string[] => Object.keys(cfg('teams'));
export const isTeam = (id: string): boolean => own.has(id) || teamIds().includes(id);
export const team = (id: string): Team => own.get(id) ?? pick<Team>('team', cfg('teams'), id);
/** The light round the end that a team defends, and behind its score. The first two have none: see `endOf()`, and the score takes their shirt's. */
export const glowOf = (id: string): string | undefined => team(id).glow;

/** The colour of the end that a team defends, on either side. A team without a light of its own has one of the arena's two, which are blue and pink. */
export const endOf = (id: string, colors: { left: string; right: string }): string =>
  glowOf(id) ?? colors[team(id).end === 'right' ? 'right' : 'left'];

/** Every team that another can play. Not the ones that look like it (`looksLike`, on either of the two), nor the one its own players come from. */
export function rivalsOf(id: string): string[] {
  const alike = (one: string): readonly string[] => team(one).looksLike;
  return teamIds().filter((other) => other !== id && other !== team(id).mates && !alike(id).includes(other) && !alike(other).includes(id));
}

export const matchTypeIds = (): string[] => Object.keys(cfg('matchTypes.types'));
export const matchType = (id: string = cfg('matchTypes.default')) =>
  pick('match type', cfg('matchTypes.types'), id);

/** How big a pitch can be, as a number of times what the arena's file says. */
export const pitchSizeIds = (): string[] => Object.keys(cfg('arenas.sizes'));
export const pitchSize = (id: string = cfg('arenas.usualSize')) => pick('size of pitch', cfg('arenas.sizes'), id);

export const keyboardPresetIds = (): string[] => Object.keys(cfg('controls.keyboard'));
export const keyboardPreset = (id: string = cfg('controls.defaultKeyboard')) =>
  pick('keyboard preset', cfg('controls.keyboard'), id);

export const gamepadPresetIds = (): string[] => Object.keys(cfg('controls.gamepad'));
export const gamepadPreset = (id: string = cfg('controls.defaultGamepad')) =>
  pick('gamepad preset', cfg('controls.gamepad'), id);

/** Every move in content/moves/. `move()` throws for one that is not there, so ask with an id from here or from the match. */
export const moveIds = (): string[] => Object.keys(cfg('moves'));
export const move = (id: string): Move => pick('move', cfg('moves'), id);

/** Ways to look at a match. */
export const cameraViewIds = (): string[] => Object.keys(cfg('camera.views'));
export const cameraView = (id: string = cfg('camera.default')) => pick('camera view', cfg('camera.views'), id);

/** Something worth a camera of its own for a moment. */
export const cameraMomentIds = (): string[] => Object.keys(cfg('camera.moments'));
export const cameraMoment = (id: string) => pick('camera moment', cfg('camera.moments'), id);

/** Shares of half the pitch, for the side whose goal is on the left. */
export const formation = (playersPerSide: number) =>
  pick('formation for this many players', cfg('game.formations'), String(playersPerSide));
