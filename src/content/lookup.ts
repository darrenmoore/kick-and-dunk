import { cfg } from './config.ts';
import type { Move } from './moves.ts';

// Teams, match types and control presets are picked by an id that is only known while playing, so it
// cannot be part of a cfg() path. An unknown id is an error here rather than undefined later.
function pick<T>(what: string, table: Readonly<Record<string, T>>, id: string): T {
  const found = Object.hasOwn(table, id) ? table[id] : undefined;
  if (found === undefined) throw new Error(`Unknown ${what} "${id}"`);
  return found;
}

export const teamIds = (): string[] => Object.keys(cfg('teams'));
export const team = (id: string) => pick('team', cfg('teams'), id);
/** The light round the end that a team defends, and behind its score. The first two have none, and take the arena's and their shirt's. */
export const glowOf = (id: string): string | undefined => {
  const its = team(id);
  return 'glow' in its ? its.glow : undefined;
};

/** Every team that another can play. Not the ones that look like it: `looksLike` in teams.json, on either of the two. */
export function rivalsOf(id: string): string[] {
  const alike = (one: string): readonly string[] => team(one).looksLike;
  return teamIds().filter((other) => other !== id && !alike(id).includes(other) && !alike(other).includes(id));
}

export const matchTypeIds = (): string[] => Object.keys(cfg('matchTypes.types'));
export const matchType = (id: string = cfg('matchTypes.default')) =>
  pick('match type', cfg('matchTypes.types'), id);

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
