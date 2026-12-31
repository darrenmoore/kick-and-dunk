import { cfg, setCfg } from '../../content/config.ts';
import type { Style } from '../../simulation/ai/numbers.ts';

/** Changed while playing, in time for this step. */
export interface SettingChange { step: number; path: string; value: unknown }

/** Settings as they are in the files, but only those that a match plays by. */
export type KeptSettings = Readonly<Record<string, unknown>>;

type Group = Record<string, unknown>;
type Path = Parameters<typeof cfg>[0];

/** What `src/simulation/` reads. A test looks for anything that is missing here. */
export const PLAYED_BY = ['game', 'ai', 'difficulty', 'arenas.backboard', 'tricks', 'moves', 'surprises'] as const satisfies readonly Path[];
/** Parts of those that are only for the eye. A star is for every move. */
export const ONLY_LOOKS: readonly string[] = ['game.cues', 'game.tuning', 'game.settings', 'game.pixelRatio', 'game.light', 'difficulty.tuning', 'difficulty.says', 'tricks.sliders', 'moves.*.cues', 'moves.*.name', 'surprises.looks', 'surprises.sounds'];
const onlyLooks = (path: string): boolean => ONLY_LOOKS.includes(path.replace(/^moves\.[^.]+\./, 'moves.*.'));

const isGroup = (value: unknown): value is Group => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Copies the groups, and leaves numbers and lists as they are: a list is replaced when it changes, never written to. */
function copyOf(value: unknown, path: string): unknown {
  if (!isGroup(value)) return value;
  const copy: Group = {};
  for (const key in value) if (!onlyLooks(`${path}.${key}`)) copy[key] = copyOf(value[key], `${path}.${key}`);
  return copy;
}

/** Tells what somebody has moved a slider for since the last time it was asked. Asked at every step, so it copies nothing. */
export function watchSettings() {
  const known: Group = {};
  for (const path of PLAYED_BY) known[path] = copyOf(cfg(path), path);

  function compare(was: Group, now: unknown, path: string, found: Omit<SettingChange, 'step'>[]): void {
    if (!isGroup(now)) return;
    for (const key in was) {
      const before = was[key];
      if (isGroup(before)) compare(before, now[key], `${path}.${key}`, found);
      else if (now[key] !== before) {
        was[key] = now[key];
        found.push({ path: `${path}.${key}`, value: now[key] });
      }
    }
  }

  return {
    /** As they were at the start. */
    start: structuredClone(known) as KeptSettings,
    changes(): Omit<SettingChange, 'step'>[] {
      const found: Omit<SettingChange, 'step'>[] = [];
      for (const path of PLAYED_BY) {
        const was = known[path];
        if (isGroup(was)) compare(was, cfg(path), path, found);
      }
      return found;
    },
  };
}

/** One that is not as it was in a saved game. A setting that is new or gone has nothing on the other side. */
export interface SettingSince { path: string; then: unknown; now: unknown }

/** A file that there was not yet, back then, had no say in that match, so nothing in it is told of. */
export function settingsSince(kept: KeptSettings): SettingSince[] {
  function compare(then: unknown, now: unknown, path: string): SettingSince[] {
    if (isGroup(then) && isGroup(now)) return [...new Set([...Object.keys(then), ...Object.keys(now)])].flatMap((key) => compare(then[key], now[key], `${path}.${key}`));
    return JSON.stringify(then) === JSON.stringify(now) ? [] : [{ path, then, now }];
  }
  return PLAYED_BY.filter((path) => path in kept).flatMap((path) => compare(copyOf(kept[path], path), copyOf(cfg(path), path), path));
}

function isPath(path: string): path is Path {
  try {
    cfg(path as Path);
    return true;
  } catch {
    return false;
  }
}

/** A style may hold any of the numbers in `difficulty.means`: a country of the tour adds some for as long as its match lasts. */
const isStylePath = (path: string): path is `difficulty.styles.${Style}` => /^difficulty\.styles\.[^.]+$/.test(path) && isPath(path);

/** Sets one, or every one in a group. Says which there is no place for any more. */
export function putSetting(path: string, value: unknown): string[] {
  if (isGroup(value) && isStylePath(path)) {
    const known = Object.entries(value).filter(([name]) => isPath(`difficulty.means.${name}`));
    setCfg(path, Object.fromEntries(known) as never);
    return Object.keys(value).filter((name) => !isPath(`difficulty.means.${name}`)).map((name) => `${path}.${name}`);
  }
  if (isGroup(value)) return Object.entries(value).flatMap(([key, each]) => putSetting(`${path}.${key}`, each));
  if (!isPath(path)) return [path];
  try {
    setCfg(path, value as never);
    return [];
  } catch {
    return [path];
  }
}

export const putSettings = (settings: KeptSettings): string[] =>
  Object.entries(settings).flatMap(([path, value]) => putSetting(path, value));
