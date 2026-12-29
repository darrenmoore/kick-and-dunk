import type { Item } from '../../content/arena.ts';
import type { FloorStyle, Piece, Setting, Settings, Values } from './piece.ts';

// Every file in these folders is found by itself, so adding a piece means adding a file.
const byName = <T>(files: Record<string, T>): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(files).map(([path, file]) => [path.replace(/^.*\/|\.ts$/g, ''), file]));

export const pieces = {
  scenery: byName(import.meta.glob<Piece>('../scenery/*.ts', { eager: true, import: 'default' })),
  elements: byName(import.meta.glob<Piece>('../elements/*.ts', { eager: true, import: 'default' })),
};
export const floors = byName(import.meta.glob<FloorStyle>('../floors/*.ts', { eager: true, import: 'default' }));

function fits(setting: Setting, value: unknown): boolean {
  switch (setting.kind) {
    case 'number': return typeof value === 'number' && value >= setting.min && value <= setting.max;
    case 'switch': return typeof value === 'boolean';
    case 'color': return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    case 'choice': return typeof value === 'string' && Object.hasOwn(setting.options, value);
  }
}

/** What the arena file says, with the piece's default wherever it says nothing or something that will not work. */
export function settingsFor(settings: Settings, given: Item['settings']): Values<Settings> {
  return Object.fromEntries(
    Object.entries(settings).map(([key, setting]) => [key, fits(setting, given[key]) ? given[key] : setting.default]),
  ) as Values<Settings>;
}
