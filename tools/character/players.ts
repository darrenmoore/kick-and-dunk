import { type Character, characterId, newCharacter, parseCharacter } from '../../src/content/character.ts';
import { cfg } from '../../src/content/config.ts';
import { teamIds } from '../../src/content/lookup.ts';
import { copyName, type Entry, type FileKind, loadEntries, same } from '../shared/files.ts';

export const characterFiles: FileKind<Character> = { folder: 'characters', parse: parseCharacter, newId: characterId };

/** One card. */
export interface PlayerEntry extends Entry<Character> {
  /** The draft before "Surprise me" changed it, when no file has it to go back to. */
  beforeSurprise?: Character;
}

// No name yet: the id comes from the name at the first save and stays, so it should be a real one.
const blank = (): Character => ({ ...newCharacter(), name: '' });

export const newEntry = (): PlayerEntry => ({ draft: blank() });
export const isUntouched = (entry: PlayerEntry) => !entry.saved && same(entry.draft, blank());

export const copyEntry = ({ draft }: PlayerEntry, names: readonly string[]): PlayerEntry =>
  ({ draft: { ...draft, name: copyName(draft.name, names, cfg('characters.limits.nameLength')) } });

/** Everyone who loads, in team and number order, plus the names of any files that do not. */
export async function loadPlayers(): Promise<{ entries: PlayerEntry[]; broken: string[] }> {
  const { entries, broken } = await loadEntries(characterFiles);
  const order = ({ draft }: PlayerEntry) => teamIds().indexOf(draft.team) * 1000 + draft.number;
  entries.sort((a, b) => order(a) - order(b) || a.draft.id.localeCompare(b.draft.id));
  return { entries, broken };
}
