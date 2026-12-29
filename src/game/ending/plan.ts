import { createRandom } from '../../core/random.ts';
import { longAgo, pickFresh } from './choose.ts';
import { type Dance, dances } from './dances.ts';
import type { Outcome } from './outcome.ts';
import { parties, type Party } from './party.ts';
import { type Memory, type Remember, remember } from './remember.ts';
import { PARTS, type Part, type Seen, withLatest } from './seen.ts';
import { type Words, words } from './words.ts';

/** Sounds to win to, from content/audio/. Losing has `lose` and drawing has `draw`. */
export const FANFARES = ['win', 'win-steel-drums', 'win-horns'] as const;

/** Everything that differs from one ending to the next. */
export interface EndingPlan {
  party: Party;
  dance: Dance;
  words: string;
  remember?: Memory;
  fanfare: string;
  /** What to remember of it for the next time. */
  seen: Seen;
}

const entries = <T>(list: Readonly<Record<string, T>>) => Object.entries(list).map(([id, entry]) => ({ id, entry }));

/** Something kind, by name, for both of the people who played. */
function saidToBoth(ending: Outcome['result']['ending'], name: string, { how, other }: NonNullable<Outcome['two']>): string {
  if (how === 'together') return `${name} and ${other.name}, what a team!`;
  return ending === 'won' ? `${other.name}, you were great!` : `${name} and ${other.name}: both stars!`;
}

/**
 * Puts an ending together. What the match was decides which words and memories are possible, and what she saw lately decides
 * which of them she gets. `ask` is what the address wants, such as `party=balloons`, for looking at one.
 */
export function planEnding({ result: { ending }, story, mine, mates, others, two }: Outcome, before: Seen, { luck, ask }: {
  luck: number; ask?: (part: Part) => string | null;
}): EndingPlan {
  const random = createRandom(luck);
  const { lately } = before;
  const won = ending === 'won';
  /** Two people played each other. Then somebody always wins, so it is nothing to count, and whoever lost is at the party too. */
  const isAgainst = two?.how === 'against';
  const seen = isAgainst ? { wins: before.wins, inARow: before.inARow } : {
    wins: before.wins + (won ? 1 : 0),
    inARow: won ? before.inARow + 1 : 0,
  };
  const about = { story, ...seen };

  const possible = entries(parties).filter(({ entry }) => entry.ending === ending && (entry.suits?.(about) ?? true) && !(isAgainst && (entry.special || entry.places.others.length === 0)));
  // What only comes after something special comes then, unless she had it not long ago.
  const usual = possible.filter(({ entry }) => !entry.special).map(({ id }) => id);
  const special = possible.filter(({ id, entry }) => entry.special?.(about) && !lately.party.slice(-usual.length).includes(id)).map(({ id }) => id);

  const sayable = entries<Words>(words).filter(({ entry }) => entry.ending === ending && (entry.fits?.(about) ?? true))
    // What can always be said waits until there is nothing to say about this match.
    .map(({ id, entry: { fits, rare = 1, first } }) => ({ id, rare: fits ? rare : 0, first }));
  // What was said after a match of another kind is not in the way.
  const said = lately.words.filter((id) => entries<Words>(words).some((each) => each.id === id && each.entry.ending === ending));
  const names = new Map([mine, ...mates, ...others].map(({ id, name }) => [id, name]));
  const memories = new Map(entries<Remember>(remember).flatMap(({ id, entry }) => {
    const memory = entry.find(story, (who) => names.get(who) ?? 'Your team');
    return memory ? [[id, { ...memory, rare: entry.rare ?? 1 }]] : [];
  }));

  const chosen: Record<Part, string | undefined> = {
    party: longAgo(special.length ? special : usual, lately.party, random),
    dance: longAgo(Object.keys(dances), lately.dance, random),
    words: pickFresh(sayable, said, random),
    remember: pickFresh([...memories].map(([id, { rare }]) => ({ id, rare })), lately.remember, random),
    fanfare: longAgo(FANFARES, lately.fanfare, random),
  };
  const lists = { party: parties, dance: dances, words, remember: Object.fromEntries(memories), fanfare: Object.fromEntries(FANFARES.map((id) => [id, id])) };
  for (const part of PARTS) {
    const wanted = ask?.(part);
    if (wanted && Object.hasOwn(lists[part], wanted)) chosen[part] = wanted;
  }

  const party = parties[chosen.party ?? ''];
  if (!party) throw new Error(`There is no way to end a match that she ${ending}`);
  const dance = entries<Dance>(dances).find(({ id }) => id === chosen.dance)?.entry ?? dances.robot;
  const spoken = entries<Words>(words).find(({ id }) => id === chosen.words)?.entry;
  return {
    party, dance,
    words: isAgainst && !ask?.('words') ? (won ? `${mine.name} wins!` : words.friends.text) : spoken?.text ?? words.win.text,
    // Most of what there is to remember is said to one person, and there are two.
    remember: two ? { icon: 'star', text: saidToBoth(ending, mine.name, two) } : memories.get(chosen.remember ?? ''),
    fanfare: ending === 'lost' ? 'lose' : ending === 'drew' ? 'draw' : chosen.fanfare ?? 'win',
    seen: {
      ...seen,
      lately: {
        party: withLatest(lately.party, chosen.party),
        // Only what was really there.
        dance: withLatest(lately.dance, won && !party.still ? chosen.dance : undefined),
        words: withLatest(lately.words, chosen.words),
        remember: withLatest(lately.remember, chosen.remember),
        fanfare: withLatest(lately.fanfare, won ? chosen.fanfare : undefined),
      },
    },
  };
}
