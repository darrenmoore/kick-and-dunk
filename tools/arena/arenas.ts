import { type Arena, arenaId, parseArena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { type Entry, type FileKind, loadEntries } from '../shared/files.ts';

export const arenaFiles: FileKind<Arena> = { folder: 'arenas', parse: parseArena, newId: arenaId };

/** One arena in the list. */
export type ArenaEntry = Entry<Arena>;

/** Every arena that loads, the one the game starts with first, plus the names of any files that do not. */
export async function loadArenas(): Promise<{ entries: ArenaEntry[]; broken: string[] }> {
  const { entries, broken } = await loadEntries(arenaFiles);
  const isFirst = ({ saved }: ArenaEntry) => Number(saved?.id === cfg('arenas.default'));
  entries.sort((a, b) => isFirst(b) - isFirst(a) || a.saved.name.localeCompare(b.saved.name));
  return { entries, broken };
}

/** What stops this arena being saved, in words, or nothing. */
export function problemWith(arena: Arena): string | undefined {
  if (!arena.name.trim()) return 'Give your arena a name, then you can save.';
  try {
    // A copy has no id until its first save, so any will do here.
    parseArena({ ...arena, id: arena.id || 'new' });
    return undefined;
  } catch (error) {
    const problem = error instanceof Error ? error.message.replace(/^Arena /, '') : 'Something here';
    return `${problem.charAt(0).toUpperCase()}${problem.slice(1)}. Then you can save.`;
  }
}
