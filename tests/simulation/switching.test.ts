import { describe, expect, it, vi } from 'vitest';
import { cfg } from '../../src/content/config.ts';
import { hintsFor } from '../../src/game/hud/hints.ts';
import { createStory } from '../../src/game/ending/story.ts';
import { createRecorder } from '../../src/game/saved/recorder.ts';
import { createPlayback } from '../../src/game/saved/playback.ts';
import { replay } from '../../src/game/saved/replay.ts';
import type { Part, SavedGame } from '../../src/game/saved/saved_game.ts';
import { storyOf } from '../../src/game/saved/story.ts';
import { entryWords } from '../../src/game/saved/words.ts';
import { watchSettings } from '../../src/game/saved/settings_kept.ts';
import { type Recipe, startMatch } from '../../src/game/start_match.ts';
import { createRandom } from '../../src/core/random.ts';
import { handedOver, personOf, steeredBy } from '../../src/simulation/steering.ts';
import type { Command, MatchEvent, MatchState, Switching } from '../../src/simulation/types.ts';
import { setUp } from './bots.ts';
import { createClumsy } from './clumsy.ts';
import { only, plainArena } from './practice.ts';

// Whole matches with ten players.
vi.setConfig({ testTimeout: 30_000 });

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const PRESS: Command = { ...STILL, switch: true };
type How = Switching['how'];

function recipeFor(people: string[], how: How | undefined, { side = 5, seed = 4 } = {}): Recipe {
  return {
    setup: { ...setUp(plainArena(), seed, side, { secondsPerHalf: 40 }), helped: people, ...(how ? { switching: { people, how } } : {}) },
    people, computer: { difficulty: 'medium', seed: seed + 1 },
  };
}

/** Plays from the presses of each person, and keeps what happened and how it was after every step. */
function play(recipe: Recipe, press: (person: string, state: MatchState) => Command, { steps = 60 * 600, look = () => {} }: { steps?: number; look?: (state: MatchState, events: MatchEvent[]) => void } = {}) {
  const running = startMatch(recipe);
  const { match, others } = running;
  const events: MatchEvent[] = [];
  for (let i = 0; i < steps && match.state.clock?.phase !== 'over'; i++) {
    const presses = Object.fromEntries(recipe.people.map((id) => [id, press(id, match.state)]));
    const now = match.step({ ...others(match.state), ...handedOver(match.state, presses) });
    events.push(...now);
    look(match.state, now);
  }
  return { state: match.state, events, running };
}
/** Presses the button once every so many steps. */
const often = (every: number) => {
  const counts: Record<string, number> = {};
  return (person: string): Command => ((counts[person] = (counts[person] ?? 0) + 1) % every === 0 ? PRESS : STILL);
};
const isPlaying = ({ clock }: MatchState) => clock?.phase === 'play';

describe('changing player with a button', () => {
  it('takes the one that was marked, once for each press, and the computer plays whoever is left', () => {
    let marked: string | undefined;
    let changes = 0;
    const { events } = play(recipeFor(['blue-1'], { 'blue-1': 'button' }), often(50), { look(state, now) {
      for (const event of only(now, 'switch')) {
        if (!isPlaying(state)) continue;
        changes++;
        expect(event.player).toBe(marked);
        expect(steeredBy(state, 'blue-1')).toBe(event.player);
        expect(personOf(state, event.player)).toBe('blue-1');
        expect(state.players.find(({ id }) => id === event.player)).toMatchObject({ team: 'blue', role: 'player' });
      }
      marked = state.next['blue-1'];
      expect(hintsFor(state, steeredBy(state, 'blue-1'), null).switch?.does).toBe(marked === undefined ? undefined : cfg('controls.actions').switch);
    } });
    expect(changes).toBeGreaterThan(5);
    expect(only(events, 'switch').length).toBeGreaterThanOrEqual(changes);
  });

  it('gives everybody commands from one hand only, whoever changes to whom', () => {
    const recipe = recipeFor(['blue-1', 'blue-2'], { 'blue-1': 'button', 'blue-2': 'button' });
    const { match, others } = startMatch(recipe);
    const press = often(40);
    for (let i = 0; i < 3000; i++) {
      const [bots, hands] = [others(match.state), handedOver(match.state, { 'blue-1': press('blue-1'), 'blue-2': press('blue-2') })];
      expect([...Object.keys(bots), ...Object.keys(hands)].sort()).toEqual(match.state.players.map(({ id }) => id).sort());
      match.step({ ...bots, ...hands });
    }
  });

  it('never gives two people of one team the same teammate, though they press at the same moment', () => {
    let both = 0;
    play(recipeFor(['blue-1', 'blue-2'], { 'blue-1': 'button', 'blue-2': 'button' }), often(30), { look(state, now) {
      const [one, two] = ['blue-1', 'blue-2'].map((id) => steeredBy(state, id));
      expect(one).not.toBe(two);
      if (isPlaying(state) && only(now, 'switch').length > 1) both++;
    } });
    expect(both).toBeGreaterThan(3);
  });

  it('leaves the player of somebody who never changes alone', () => {
    play(recipeFor(['blue-1', 'blue-2'], { 'blue-1': 'button' }), often(30), { look(state) {
      expect(steeredBy(state, 'blue-2')).toBe('blue-2');
      expect(steeredBy(state, 'blue-1')).not.toBe('blue-2');
      expect(state.next['blue-2']).toBeUndefined();
    } });
  });

  it('does nothing with only the keeper to change to, nor with the ball', () => {
    const { events } = play(recipeFor(['blue-1'], { 'blue-1': 'button' }, { side: 2 }), often(30));
    expect(only(events, 'switch')).toEqual([]);
    play(recipeFor(['blue-1'], { 'blue-1': 'button' }), often(30), { look(state) {
      const me = state.players.find(({ id }) => id === steeredBy(state, 'blue-1'));
      if (me?.ball !== null) expect(state.next['blue-1']).toBeUndefined();
    } });
  });

  it('makes everybody themselves again at a kick-off', () => {
    let kickOffs = 0;
    play(recipeFor(['blue-1'], { 'blue-1': 'button' }), often(35), { look(state) {
      if (state.clock?.phase !== 'kick-off') return;
      kickOffs++;
      expect(state.plays).toEqual({});
    } });
    expect(kickOffs).toBeGreaterThan(10);
  });

  it('is no press of anything else for whoever she becomes', () => {
    // She holds shoot all the time and nobody lets go, so nobody of hers may shoot because of a change.
    const recipe = recipeFor(['blue-1'], { 'blue-1': 'button' });
    let last: string | undefined;
    const random = createRandom(8);
    play(recipe, () => ({ ...STILL, shoot: true, switch: random() < 0.05 }), { steps: 2500, look(state, now) {
      const mine = steeredBy(state, 'blue-1');
      if (last && last !== mine) expect(only(now, 'jump').filter(({ player }) => player === mine)).toEqual([]);
      last = mine;
    } });
  });
});

describe('changing player by itself', () => {
  it('goes along with a pass of hers, and with nobody else\'s', () => {
    const recipe = recipeFor(['blue-1'], { 'blue-1': 'itself' }, { side: 3 });
    const { match, others } = startMatch(recipe);
    const [her, mate, ball] = [match.state.players.find(({ id }) => id === 'blue-1'), match.state.players.find(({ id }) => id === 'blue-2'), match.state.balls[0]];
    if (!her || !mate || !ball) throw new Error('Somebody is missing');
    while (match.state.clock?.phase !== 'play') match.step(others(match.state));
    for (const each of match.state.players) if (each.team === 'red') each.position = { x: 9, y: 0, z: each.role === 'keeper' ? 0 : 6 };
    her.position = { x: -3, y: 0, z: 0 };
    mate.position = { x: 3, y: 0, z: 0 };
    ball.position = { x: -2.6, y: cfg('game.ball.radius'), z: 0 };
    Object.assign(ball, { held: 'free', holder: null });
    for (const each of match.state.players) each.ball = null;
    match.step({});
    expect(ball.holder).toBe('blue-1');
    const events = match.step({ 'blue-1': { ...STILL, move: { x: 1, z: 0 }, pass: true } });
    expect(only(events, 'switch')).toEqual([{ type: 'switch', person: 'blue-1', from: 'blue-1', player: 'blue-2' }]);
    for (let i = 0; i < 60 && ball.holder === null; i++) match.step({});
    expect(ball.holder).toBe('blue-2');
  });
});

it('changes nothing about a match in which nobody does it', () => {
  const hands = (recipe: Recipe) => createClumsy(recipe.setup, 'blue-1', 9);
  const [off, on] = [recipeFor(['blue-1'], undefined), recipeFor(['blue-1'], { 'blue-1': 'button' })];
  const [without, withIt] = [hands(off), hands(on)];
  const [plain, other] = [play(off, (_, state) => ({ ...without(state), switch: true })), play(on, (_, state) => withIt(state))];
  expect(plain.state.plays).toEqual({});
  expect(plain.state.next).toEqual({});
  expect(JSON.stringify({ ...other.state, next: {} })).toBe(JSON.stringify(plain.state));
});

/** A whole match in which two people change a lot, kept as the game does it. `often` is the share of steps in which they press for it. */
function keptMatch(recipe: Recipe, look: (state: MatchState, events: MatchEvent[]) => void, often = 0.05) {
  const settings = watchSettings();
  const { match, others } = startMatch(recipe);
  const recorder = createRecorder(match.state, { people: recipe.people, stepsPerSecond: 60 });
  const random = createRandom(3);
  // One for each player, because it looks at where that one is.
  const hands = Object.fromEntries(match.state.players.map(({ id }, i) => [id, createClumsy(recipe.setup, id, 20 + i)]));
  const press = (player: string) => hands[player]?.(match.state) ?? STILL;
  while (match.state.clock?.phase !== 'over') {
    const presses = Object.fromEntries(recipe.people.map((id) => [id, { ...press(steeredBy(match.state, id)), switch: random() < often }]));
    const events = match.step({ ...others(match.state), ...handedOver(match.state, presses) });
    recorder.step(presses, events);
    look(match.state, events);
  }
  const part = recorder.cut()?.();
  return JSON.parse(JSON.stringify({
    version: 1, number: 1, id: 'test-game', parts: [part] satisfies (Part | undefined)[],
    start: { at: '2026-12-29T10:00:00.000Z', mode: 'match', recipe, cast: [], settings: settings.start, stepsPerSecond: 60, keepSteps: 1e6 },
  })) as SavedGame;
}

it('comes out the same when a match with many changes is played again from what was pressed', () => {
  let changes = 0;
  const after: MatchState['plays'][] = [];
  const game = keptMatch(recipeFor(['blue-1', 'red-1'], { 'blue-1': 'button', 'red-1': 'itself' }), (state, events) => {
    changes += only(events, 'switch').length;
    after.push({ ...state.plays });
  });
  expect(changes).toBeGreaterThan(20);
  expect(replay(game)).toEqual({ result: 'same' });
  const playback = createPlayback(game);
  for (let step = 100; step <= after.length; step += 100) expect(playback.stateAt(step).plays).toEqual(after[step - 1]);
});

describe('what is told afterwards', () => {
  it('gives a score to whoever pressed the button, at the end and in the saved game', () => {
    let asSomebodyElse = 0;
    for (const seed of [5, 6, 7, 8, 9]) {
      const recipe: Recipe = {
        ...recipeFor(['blue-1', 'blue-2'], { 'blue-1': 'button', 'blue-2': 'itself' }, { side: 4, seed }), computer: { difficulty: 'easy', seed },
      };
      const story = createStory({ mine: 'blue-1', players: recipe.setup.players });
      /** Who sent each ball off, written down as it happened. */
      const sent = new Map<number, { player: string; person: string | undefined }>();
      const people: (string | undefined)[] = [];
      const scored: (string | null)[] = [];
      let plays: MatchState['plays'] = {};
      const game = keptMatch(recipe, (state, events) => {
        const personNow = (player: string) => recipe.people.find((id) => (plays[id] ?? id) === player);
        for (const event of events) {
          if (event.type === 'kick' || event.type === 'throw' || event.type === 'pass') sent.set(event.ball, { player: event.player, person: personNow(event.player) });
          if (event.type !== 'goal' && event.type !== 'hoop') continue;
          const from = sent.get(event.ball);
          const person = from?.player === event.player ? from?.person : event.player === null ? undefined : personNow(event.player);
          people.push(person);
          scored.push(event.player);
          if (person && person !== event.player) asSomebodyElse++;
        }
        plays = { ...state.plays };
        story.step(events, state);
        // Now and then, or they are never anybody long enough to score.
      }, 0.01);
      const told = storyOf(game);
      const own = told.entries.flatMap((entry) => (entry.kind === 'score' ? [entry.ownGoal] : []));
      const names = (id: string) => id;
      const said = told.entries.flatMap((entry) => (entry.kind === 'score' && !entry.ownGoal ? [entryWords(entry, names)] : []));
      const should = people.flatMap((person, i) => {
        const score = scored[i];
        if (!score || own[i]) return [];
        const who = person ?? (recipe.people.includes(score) ? 'the computer' : score);
        return [who === score ? ` by ${score},` : ` by ${score} (played by ${who}),`];
      });
      expect(said.map((words, i) => words.includes(should[i] ?? '?'))).toEqual(should.map(() => true));
      const isPerson = (id: string | null) => (id !== null && recipe.people.includes(id) ? id : undefined);
      expect(story.tell().scores.map(({ player }) => isPerson(player))).toEqual(people.map((person, i) => (own[i] ? undefined : person)));
      for (const { player, goals, hoops } of told.totals) {
        expect(goals + hoops, player).toBe(story.tell().scores.filter((score) => score.player === player).length);
      }
    }
    expect(asSomebodyElse).toBeGreaterThan(3);
  });

  it('does not count the way to somebody else as running', () => {
    const recipe = recipeFor(['blue-1'], { 'blue-1': 'button' });
    const story = createStory({ mine: 'blue-1', players: recipe.setup.players });
    let most = 0;
    let last = 0;
    play(recipe, often(30), { steps: 2000, look(state, events) {
      story.step(events, state);
      most = Math.max(most, story.tell().metres - last);
      last = story.tell().metres;
    } });
    expect(last).toBeGreaterThan(0);
    // Nobody runs further in one step than this.
    expect(most).toBeLessThan(0.3);
  });
});
