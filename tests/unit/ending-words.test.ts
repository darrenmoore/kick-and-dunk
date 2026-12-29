import { describe, expect, it } from 'vitest';
import { remember } from '../../src/game/ending/remember.ts';
import type { Score, Story } from '../../src/game/ending/story.ts';
import { type Words, words } from '../../src/game/ending/words.ts';

/**
 * One letter for each score, in order: H is a hoop of hers, h a long one, G a goal of hers, m one of her teammate Mo,
 * n one of her teammate Nia, x one of the others. Everything is worth 1.
 */
function match(line: string, more: Partial<Story> = {}, last: Partial<Score> = {}): Story {
  let ahead = 0;
  const scores = [...line].map((letter, i): Score => {
    const ours = letter !== 'x';
    const before = ahead;
    ahead += ours ? 1 : -1;
    const type = letter.toLowerCase() === 'h' ? 'hoop' : 'goal';
    const player = { H: 'ann', h: 'ann', G: 'ann', m: 'mo', n: 'nia' }[letter] ?? 'xan';
    return { team: ours ? 'blue' : 'red', player, type, points: 1, long: letter === 'h', at: 30 + i * 10, golden: false, before, after: ahead };
  });
  const end = scores.at(-1);
  if (end) Object.assign(end, last);
  const theirs = [...line].filter((letter) => letter === 'x').length;
  return { mine: 'ann', team: 'blue', scores, ours: line.length - theirs, theirs, saves: {}, won: {}, passes: 0, metres: 0, seconds: 0, ...more };
}

type Id = keyof typeof words;
const says = (id: Id, story: Story, inARow = 1) => (words[id] as Words).fits?.({ story, inARow });
const long = (metres: number) => match('xG', {}, { metres });

// Straight from what the words mean to somebody who saw the match: true, and then only just not.
const TRUE_AND_NOT: [id: Id, yes: Story, no: Story, yesRow?: number, noRow?: number][] = [
  ['golden-goal', match('xGG', {}, { golden: true }), match('xGG')],
  ['buzzer', match('xGG', {}, { left: 0.9 }), match('xGG', {}, { left: 1.1 })],
  ['golden-goal', match('xGG', {}, { golden: true }), match('xGH', {}, { golden: true })],
  ['golden-hoop', match('xGH', {}, { golden: true }), match('xGG', {}, { golden: true })],
  ['golden-hoop', match('xGH', {}, { golden: true }), match('xGH')],
  // Won by one, and the winning one in the last ten seconds.
  ['just-in-time', match('xGG', {}, { left: 9.9 }), match('xGG', {}, { left: 10.1 })],
  ['just-in-time', match('xGG', {}, { left: 9.9 }), match('xGG', {}, { left: undefined })],
  ['just-in-time', match('GxG', {}, { left: 3 }), match('GGG', {}, { left: 3 })],
  // The last one was late, but they were in front already.
  ['just-in-time', match('GxG', {}, { left: 3 }), match('GGx', {}, { left: 3 })],
  ['comeback', match('xxxGGGG'), match('xxGGG')],
  ['big-win', match('GGGGG'), match('GGGGGx')],
  ['huge-win', match('GGGGGGGGGG'), match('GGGGGGGGGGx')],
  ['flying-start', match('G', {}, { at: 10 }), match('G', {}, { at: 10.1 })],
  ['flying-start', match('m', {}, { at: 4 }), match('x', {}, { at: 4 })],
  ['strong-finish', match('xGmn'), match('xGmnx')],
  ['strong-finish', match('xGmn'), match('Gmn')],
  ['first-and-last', match('GxG'), match('GGm')],
  ['first-and-last', match('GmG'), match('mGG')],
  ['what-saves', match('G', { saves: { mo: 3, ann: 1 } }), match('G', { saves: { mo: 3 } })],
  ['pass-masters', match('G', { passes: 6 }), match('G', { passes: 5 })],
  ['ball-winner', match('G', { won: { ann: 5 } }), match('G', { won: { ann: 4, mo: 9 } })],
  ['so-close', match('xGG'), match('GG')],
  ['nobody-past', match('GG'), match('GGx')],
  ['hoop-machine', match('HhH'), match('HHm')],
  ['goal-machine', match('GGGGG'), match('GGGGm')],
  ['hat-trick', match('GGG'), match('GGH')],
  ['both-ways', match('GH'), match('mH')],
  ['way-out', match('h'), match('H')],
  ['on-fire', match('GmGmG'), match('GmGxmGm')],
  ['teamwork', match('Gm'), match('GGG')],
  ['never-behind', match('GxG'), match('xGG')],
  ['and-again', match('G'), match('G'), 2, 1],
  ['three-in-a-row', match('G'), match('G'), 3, 4],
  ['five-in-a-row', match('G'), match('G'), 10, 4],
  ['nearly', match('Gxx'), match('Gxxx')],
  ['great-goals', match('GHxxx'), match('Gmxxx')],
  ['fighters', match('xxxG'), match('xxGx')],
  ['super', match('x', { saves: { mo: 3, ann: 1 } }), match('x', { saves: { mo: 3 } })],
  ['back-level', match('xG'), match('Gx')],
  ['both-great', match('GxGxGxGx'), match('GxGxGx')],
];

describe('the words', () => {
  it.each(TRUE_AND_NOT)('%s: only when it is true', (id, yes, no, yesRow, noRow) => {
    expect([says(id, yes, yesRow), says(id, no, noRow)]).toEqual([true, false]);
  });

  it('that claim something are all checked here', () => {
    const claims = Object.entries<Words>(words).filter(([, { fits }]) => fits).map(([id]) => id);
    expect(claims.filter((id) => !TRUE_AND_NOT.some(([checked]) => checked === id))).toEqual([]);
  });

  it.each(['won', 'lost', 'drew'])('for a match she %s always has more than one left to say', (ending) => {
    expect(Object.values<Words>(words).filter((each) => each.ending === ending && !each.fits).length).toBeGreaterThanOrEqual(3);
  });

  it('are short enough for the card', () => {
    expect(Object.values<Words>(words).filter(({ text }) => text.length > 16)).toEqual([]);
  });
});

const recalls = (id: keyof typeof remember, story: Story) => remember[id].find(story, (who) => ({ mo: 'Mo', nia: 'Nia' })[who] ?? who)?.text;

describe('one thing to remember', () => {
  const checked: [id: keyof typeof remember, yes: Story, text: string, no: Story][] = [
    ['far-shot', long(12.9), 'You scored from 12 metres!', long(7.9)],
    ['in-a-row', match('GxHGGx'), 'You scored 3 in a row!', match('GGmG')],
    ['team-in-a-row', match('xGmGn'), 'Your team scored 4 in a row!', match('GmGxG')],
    ['quick', match('G', {}, { at: 7.2 }), 'You scored after 8 seconds!', match('m', {}, { at: 7.2 })],
    ['quick', match('G', {}, { at: 5 }), 'You scored after 5 seconds!', match('G', {}, { at: 8.1 })],
    ['hoops', match('HhG'), 'You got 2 hoops!', match('HG')],
    ['goals', match('GHG'), 'You got 2 goals!', match('GH')],
    ['long-hoops', match('hG'), 'A hoop from way out!', match('HG')],
    ['long-hoops', match('hxh'), '2 hoops from way out!', match('xx')],
    ['points', match('GHGG'), 'You got 4 points!', match('GHGm')],
    ['first', match('Gx'), 'You scored first!', match('mG')],
    ['last', match('xG'), 'You scored the last one!', match('Gm')],
    ['scorers', match('Gmn'), '3 of you scored!', match('GmG')],
    ['saves', match('G', { saves: { ann: 1, mo: 3 } }), 'Mo made 3 saves!', match('G', { saves: { ann: 2, mo: 2 } })],
    ['saves', match('G', { saves: { ann: 4 } }), 'You made 4 saves!', match('G')],
    ['mate', match('GGGnmn'), 'Nia scored 2!', match('GGnm')],
    ['tackles', match('G', { won: { ann: 3, mo: 9 } }), 'You won the ball 3 times!', match('G', { won: { ann: 2, mo: 9 } })],
    ['passes', match('G', { passes: 4 }), '4 good passes!', match('G', { passes: 3 })],
    ['ran', match('G', { metres: 648.7 }), 'You ran 640 metres!', match('G', { metres: 99 })],
    ['ball', match('G', { seconds: 15.9 }), 'You had the ball for 15 seconds!', match('G', { seconds: 14.9 })],
  ];

  it.each(checked)('%s: only when it is true, and never more than it was', (id, yes, text, no) => {
    expect([recalls(id, yes), recalls(id, no)]).toEqual([text, undefined]);
  });

  it('is checked here, whatever it is', () => {
    expect(Object.keys(remember).filter((id) => !checked.some(([each]) => each === id))).toEqual([]);
  });
});
