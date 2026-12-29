import { describe, expect, it, vi } from 'vitest';
import { newCharacter } from '../../src/content/character.ts';
import { createRandom } from '../../src/core/random.ts';
import { pickFresh } from '../../src/game/ending/choose.ts';
import type { Outcome } from '../../src/game/ending/outcome.ts';
import { parties } from '../../src/game/ending/party.ts';
import { planEnding } from '../../src/game/ending/plan.ts';
import { readSeen, type Store, writeSeen } from '../../src/game/ending/seen.ts';
import { quietStory, type Score } from '../../src/game/ending/story.ts';

type Ending = Outcome['result']['ending'];

const player = (id: string, team: string) => ({ ...newCharacter(), id, team });
/** Nothing worth telling happened, so that only the choosing makes a difference. */
function outcome(ending: Ending, ours = 2, theirs = 1, scores: readonly Score[] = []): Outcome {
  return {
    result: { ending, left: { team: 'blue', score: ours }, right: { team: 'red', score: theirs } },
    mine: player('ann', 'blue'), mates: [player('mo', 'blue')], others: [player('xan', 'red')],
    story: { ...quietStory('ann', 'blue', ours, theirs), scores },
  };
}

function memory(start: Record<string, string> = {}): Store {
  const kept = new Map(Object.entries(start));
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
}

/** One match after another on the same computer. What is kept in between is read again each time, as after closing the game. */
function play(endings: readonly Ending[], { luck = 1, store = memory() } = {}) {
  return endings.map((ending, i) => {
    const plan = planEnding(outcome(ending), readSeen(store), { luck: luck * 1000 + i });
    writeSeen(store, plan.seen);
    const party = Object.keys(parties).find((id) => parties[id] === plan.party) ?? '';
    // Nobody dances at some parties, so there she has seen none.
    return { ...plan, party, dance: plan.party.still ? undefined : plan.dance.clip };
  });
}
const wins = (many: number): Ending[] => Array.from({ length: many }, () => 'won');
const again = <T>(list: readonly T[]) => list.filter((each, i) => i > 0 && each === list[i - 1]);
const LUCKS = Array.from({ length: 30 }, (_, i) => i + 1);

describe('endings one after another', () => {
  it.each(LUCKS)('20 wins never have the same party, dance or words twice running (%i)', (luck) => {
    const seen = play(wins(20), { luck });
    expect([again(seen.map(({ party }) => party)), again(seen.flatMap(({ dance }) => dance ?? [])), again(seen.map(({ words }) => words))]).toEqual([[], [], []]);
  });

  it.each(LUCKS)('ten wins are ten different endings (%i)', (luck) => {
    const looks = play(wins(10), { luck }).map(({ party, dance, words }) => `${party}, ${dance}, ${words}`);
    expect(new Set(looks).size).toBe(10);
  });

  it('shows every party for a win within 25 of them', () => {
    const possible = Object.keys(parties).filter((id) => parties[id]?.ending === 'won');
    expect(new Set(play(wins(25)).map(({ party }) => party)).size).toBe(possible.length);
  });

  it.each(['lost', 'drew'] as const)('a row of matches she %s differs each time', (ending) => {
    const seen = play(Array.from({ length: 12 }, () => ending));
    expect([again(seen.map(({ party }) => party)), again(seen.map(({ words }) => words))]).toEqual([[], []]);
    expect(seen.every(({ party }) => parties[party]?.ending === ending)).toBe(true);
  });
});

describe('somebody who wins easily', () => {
  /** Twenty matches that are much the same: she scores nearly everything, early and late, and the others hardly ever. */
  function easyWins(seed: number) {
    const random = createRandom(seed);
    const store = memory();
    return Array.from({ length: 20 }, (_, match) => {
      let ahead = 0;
      const scores = Array.from({ length: 12 + Math.floor(random() * 10) }, (_, i): Score => {
        const theirs = i > 0 && random() < 0.08;
        const hoop = random() < 0.15;
        const before = ahead;
        ahead += theirs ? -1 : 1;
        return {
          team: theirs ? 'red' : 'blue', player: theirs ? 'xan' : random() < 0.9 ? 'ann' : 'mo', type: hoop ? 'hoop' : 'goal', points: 1, long: hoop && random() < 0.3,
          metres: 4 + random() * 9, at: 5 + i * 8, left: 170 - i * 8, golden: false, before, after: ahead,
        };
      });
      const theirs = scores.filter(({ team }) => team === 'red').length;
      const planned = outcome('won', scores.length - theirs, theirs, scores);
      const plan = planEnding({ ...planned, story: { ...planned.story, won: { ann: 4 }, saves: { mo: 2 }, passes: 1, metres: 700, seconds: 80 } }, readSeen(store), { luck: seed * 100 + match });
      writeSeen(store, plan.seen);
      return { words: plan.words, remember: plan.seen.lately.remember.at(-1) ?? '' };
    });
  }
  const most = (list: readonly string[]) => Math.max(...list.map((one) => list.filter((two) => two === one).length));

  it.each(LUCKS)('hears no words more than twice in 20 wins, and no kind of memory more than three times (%i)', (seed) => {
    const seen = easyWins(seed);
    expect(most(seen.map(({ words }) => words))).toBeLessThanOrEqual(2);
    expect(most(seen.map(({ remember }) => remember))).toBeLessThanOrEqual(3);
  });
});

it('says what only this match can say, even if she had it not long ago, but not twice running', () => {
  const fitting = [{ id: 'golden', rare: 3, first: true }, { id: 'big', rare: 3 }, { id: 'small', rare: 1 }];
  const pick = (seen: string[]) => pickFresh(fitting, seen, createRandom(1));
  expect([pick([]), pick(['golden', 'a', 'b']), pick(['a', 'golden']), pick(['golden', 'big']), pick(['small', 'big', 'golden'])]).toEqual(['golden', 'golden', 'big', 'small', 'small']);
});

it('has a dance battle only after a win by one', () => {
  const can = (ours: number, theirs: number) => parties['dance-battle']?.suits?.({ story: quietStory('ann', 'blue', ours, theirs), wins: 1, inARow: 1 });
  expect([can(3, 2), can(4, 2)]).toEqual([true, false]);
  const seen = LUCKS.map((luck) => planEnding(outcome('won', 4, 2), readSeen(memory()), { luck }).party);
  expect(seen).not.toContain(parties['dance-battle']);
});

describe('something special', () => {
  const partyOf = (seen: ReturnType<typeof play>) => seen.map(({ party }) => party);

  it('is the giant cup for the fifth win, whatever came in between', () => {
    const seen = partyOf(play(['won', 'lost', 'won', 'won', 'drew', 'won', 'won']));
    expect(seen.indexOf('cup')).toBe(6);
  });

  it('is the bus for the third win running, and not for a third win with a draw in it', () => {
    expect(partyOf(play(wins(3)))[2]).toBe('bus');
    expect(partyOf(play(['won', 'won', 'drew', 'won']))).not.toContain('bus');
  });

  it('is the bus for a big win or a comeback', () => {
    const fresh = readSeen(memory());
    const behind: Score = { team: 'red', player: 'xan', type: 'goal', points: 1, long: false, at: 9, golden: false, before: -2, after: -3 };
    const planned = [outcome('won', 6, 1), outcome('won', 4, 3, [behind]), outcome('won', 5, 1)].map((each) => planEnding(each, fresh, { luck: 1 }).party);
    expect(planned.map((party) => party === parties.bus)).toEqual([true, true, false]);
  });
});

describe('what is remembered', () => {
  it('starts afresh when it cannot be read, and the game goes on', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken: Store = { getItem: () => { throw new Error('No.'); }, setItem: () => { throw new Error('No.'); } };
    expect(play(['won'], { store: broken })[0]?.party).toBeTruthy();
    for (const kept of ['{', '7', 'null', '{"lately":7,"wins":-3,"inARow":"x"}', '{"lately":{"party":[1,null]}}']) {
      expect(readSeen(memory({ 'kick-and-dunk.endings': kept }))).toEqual(readSeen(memory()));
    }
    warn.mockRestore();
  });

  it('may have parties in it that are gone', () => {
    const kept = JSON.stringify({ lately: { party: ['gone-long-ago'] }, wins: 2, inARow: 1 });
    expect(play(['won'], { store: memory({ 'kick-and-dunk.endings': kept }) })[0]?.party).toBeTruthy();
  });
});

describe('asking for one in the address', () => {
  const ask = (wanted: Record<string, string>) => planEnding(outcome('won'), readSeen(memory()), { luck: 1, ask: (part) => wanted[part] ?? null });

  it('gets just that', () => {
    expect(ask({ party: 'balloons', dance: 'robot', words: 'comeback' })).toMatchObject({ party: { label: parties.balloons?.label }, dance: { clip: 'robot' }, words: 'What a comeback!' });
  });

  it('gets any other for one that does not exist', () => {
    expect(ask({ party: 'dinosaurs', dance: 'constructor' }).party.ending).toBe('won');
  });
});
