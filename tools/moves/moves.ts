import { cfg } from '../../src/content/config.ts';
import { type Move, moves, parseMove } from '../../src/content/moves.ts';
import type { AnyButton } from '../../src/simulation/types.ts';
import { momentCalled } from '../../src/simulation/moves/moments.ts';
import { type Entry, type FileKind, loadEntries } from '../shared/files.ts';

export type MoveEntry = Required<Entry<Move>>;

export const moveFiles: FileKind<Move> = {
  folder: 'moves', parse: parseMove,
  // A new move also needs a line in src/content/moves.ts, so it starts with a file made by hand.
  newId: () => { throw new Error('This page only changes moves that there are'); },
};

/** In the order of `tricks.usual`, and whatever nobody has yet after them. */
function inOrder(entries: MoveEntry[]): MoveEntry[] {
  const usual = cfg('tricks.usual');
  const place = ({ saved: { id } }: MoveEntry) => (usual.includes(id) ? usual.indexOf(id) : usual.length);
  return entries.sort((a, b) => place(a) - place(b) || a.saved.name.localeCompare(b.saved.name));
}

/** Every move that loads, and the names of the files that do not. Throws when the server is off. */
export async function loadMoves(): Promise<{ entries: MoveEntry[]; broken: string[] }> {
  const { entries, broken } = await loadEntries(moveFiles);
  return { entries: inOrder(entries), broken };
}

/** The ones the game was built with, to play with when there is no server. */
export const builtIn = (): MoveEntry[] => inOrder(Object.values(moves).map((move) => ({ draft: move, saved: move })));

export const buttonOf = (move: Move): AnyButton | undefined => momentCalled(move.moment)?.button;
export const isSuper = (move: Move): boolean => momentCalled(move.moment)?.super ?? false;

/** What stops it being saved, in words, or nothing. */
export function problemWith(move: Move): string | undefined {
  if (!move.name.trim()) return 'Give your move a name, then you can save.';
  try {
    parseMove(move);
    return undefined;
  } catch (error) {
    return `${error instanceof Error ? error.message : 'Something here is wrong'}. Then you can save.`;
  }
}
