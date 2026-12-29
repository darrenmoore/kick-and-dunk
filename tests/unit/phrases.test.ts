import { expect, it } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { move } from '../../src/content/lookup.ts';
import { createPhrases } from '../../src/game/hud/phrases.ts';

it('never says what comes often the same way twice running, and only what was painted ahead', () => {
  for (let luck = 0; luck < 20; luck++) {
    const phrases = createPhrases(luck);
    const goals = Array.from({ length: 6 }, () => phrases.say('goal'));
    expect(goals.every((words, i) => words !== goals[i - 1]), goals.join(' ')).toBe(true);
    expect(phrases.all('goal')).toEqual(expect.arrayContaining(goals));
  }
});

it('has other words in other matches', () => {
  const said = new Set(Array.from({ length: 40 }, (_, luck) => createPhrases(luck).sayMove('header')));
  expect([...said].sort()).toEqual([...cfg('hud.words.moves')['header']].sort());
});

it('says what is in the file of a move that is in no list, and nothing for one without words', () => {
  const listed = Object.keys(cfg('hud.words.moves'));
  const others = ['dodge', 'sliding-tackle'].filter((id) => !listed.includes(id));
  expect(others.length).toBeGreaterThan(0);
  for (const id of others) {
    const { scored, cues } = move(id);
    expect(createPhrases(1).sayMove(id)).toBe(scored ?? cues.worked.words ?? undefined);
  }
});
