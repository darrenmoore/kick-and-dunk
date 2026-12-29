import type { Effect } from './effect.ts';
import type { Graphic } from './graphic.ts';

// Every file in these folders is found by itself, so adding one means adding a file.
const byName = <T>(files: Record<string, T>): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(files).map(([path, file]) => [path.replace(/^.*\/|\.ts$/g, ''), file]));

export const effects = byName(import.meta.glob<Effect>('../effects/*.ts', { eager: true, import: 'default' }));
export const graphics = byName(import.meta.glob<Graphic<unknown>>('../graphics/*.ts', { eager: true, import: 'default' }));
