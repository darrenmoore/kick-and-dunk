import { cfg } from '../../content/config.ts';
import { move } from '../../content/lookup.ts';
import { createRandom } from '../../core/random.ts';

type Kind = Exclude<keyof ReturnType<typeof lists>, 'often' | 'moves'>;
const lists = () => cfg('hud.words');

/**
 * What to say in big letters, never the same way twice running for whatever comes often. A match knows only one or two ways for each,
 * because they are painted before it begins, and that takes a tenth of a second for each. The next match has others.
 */
export function createPhrases(luck: number) {
  const random = createRandom(luck);
  const known = new Map<string, { ways: readonly string[]; next: number }>();

  function waysOf(name: string, all: readonly string[]) {
    let found = known.get(name);
    if (!found) {
      const { ways: several, of } = lists().often;
      const left = [...all];
      const ways: string[] = [];
      while (ways.length < (of.includes(name) ? several : 1) && left.length) ways.push(...left.splice(Math.floor(random() * left.length), 1));
      known.set(name, found = { ways, next: 0 });
    }
    return found;
  }
  function next(name: string, all: readonly string[]): string {
    const found = waysOf(name, all);
    return found.ways[found.next++ % found.ways.length] ?? '';
  }
  /** What a move says: when it goes in, or for one that does not score, when it came off. A move that is in no list says what is in its own file. */
  function forMove(id: string): readonly string[] {
    const { scored, cues } = move(id);
    const own = scored ?? cues.worked.words;
    const more: Readonly<Record<string, readonly string[]>> = lists().moves;
    return own === null ? [] : Object.hasOwn(more, id) ? more[id] ?? [own] : [own];
  }

  return {
    say: (kind: Kind): string => next(kind, lists()[kind]),
    /** Nothing for a move that has no words. */
    sayMove: (id: string): string | undefined => (forMove(id).length ? next(id, forMove(id)) : undefined),
    /** Everything that can be said about these in this match, to be painted ahead. */
    all: (kind: Kind): readonly string[] => waysOf(kind, lists()[kind]).ways,
    allForMove: (id: string): readonly string[] => waysOf(id, forMove(id)).ways,
  };
}
