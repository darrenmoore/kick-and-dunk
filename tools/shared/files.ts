import { type ContentKind, listContent, loadContent, saveContent } from '../../src/content/client.ts';

/** One thing being worked on. It is never changed in place, so a new draft object means something changed. */
export interface Entry<T> {
  draft: T;
  /** What is in the file. Missing until the first save. */
  saved?: T;
}

/** A kind of thing that is kept in files, and how to check and name one. */
export interface FileKind<T> {
  folder: ContentKind;
  parse(value: unknown): T;
  newId(name: string, taken: readonly string[]): string;
}

interface Named { id: string; name: string }

export const same = (a: object, b: object) => JSON.stringify(a) === JSON.stringify(b);
export const isUnsaved = <T extends object>({ draft, saved }: Entry<T>) => !saved || !same(draft, saved);

async function loadOne<T extends Named>({ folder, parse }: FileKind<T>, name: string): Promise<T> {
  const saved = parse(await loadContent(folder, name));
  // Saving goes to the id, so a file under another name would overwrite something else.
  if (saved.id !== name) throw new Error(`${name}.json says its id is ${saved.id}`);
  return saved;
}

/** Everything that loads, plus the names of any files that do not. Throws when the server is off. */
export async function loadEntries<T extends Named>(kind: FileKind<T>): Promise<{ entries: Required<Entry<T>>[]; broken: string[] }> {
  const broken: string[] = [];
  const entries: Required<Entry<T>>[] = [];
  await Promise.all(
    (await listContent(kind.folder)).map(async (name) => {
      try {
        const saved = await loadOne(kind, name);
        entries.push({ draft: saved, saved });
      } catch (error) {
        console.warn(error);
        broken.push(name);
      }
    }),
  );
  return { entries, broken };
}

/** The file was edited, by hand or in another tab, since this page read it. */
export class ChangedElsewhere<T> extends Error {
  /** What is in it now, or nothing if that will not open. */
  readonly inFile?: T;
  constructor(name: string, inFile?: T) {
    super(`${name}.json has changed since it was opened`);
    this.inFile = inFile;
  }
}

/**
 * Saves the draft as it is now. Anything changed while it was saving stays as an unsaved change. Throws
 * ChangedElsewhere instead of writing over someone else's work, unless told to `replace` it.
 */
export async function saveEntry<T extends Named>(kind: FileKind<T>, entry: Entry<T>, replace = false): Promise<void> {
  const { folder, parse, newId } = kind;
  const before = entry.draft;
  // Asked again each time, so a file made elsewhere, or one that would not open, is never replaced.
  const names = await listContent(folder);
  const id = entry.saved?.id ?? newId(before.name, names);
  if (entry.saved && names.includes(id) && !replace) {
    const inFile = await loadOne(kind, id).catch(() => undefined);
    if (!inFile || !same(inFile, entry.saved)) throw new ChangedElsewhere(id, inFile);
  }
  const saved = parse({ ...before, id });
  await saveContent(folder, id, saved);
  entry.saved = saved;
  entry.draft = entry.draft === before ? saved : { ...entry.draft, id };
}

/** "Zoe" becomes "Zoe 2", or the next number that is free. */
export function copyName(name: string, names: readonly string[], longest: number): string {
  const base = name.trim().replace(/ \d+$/, '');
  let copy = base;
  for (let n = 2; base && names.includes(copy); n++) {
    copy = `${base.slice(0, longest - ` ${n}`.length).trimEnd()} ${n}`;
  }
  return copy;
}
