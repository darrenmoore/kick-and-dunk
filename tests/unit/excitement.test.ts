import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { cfg, setCfg } from '../../src/content/config.ts';
import { createStepper } from '../../src/core/clock.ts';
import { createRandom } from '../../src/core/random.ts';
import { createChooser, type Shown } from '../../src/game/excitement/choose.ts';
import { createThrills } from '../../src/game/excitement/thrills.ts';
import { aimArenaCamera } from '../../src/presentation/arena/camera.ts';
import { createShow } from '../../src/presentation/match/show.ts';
import type { CloseCall } from '../../src/simulation/excitement/moment.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { createMatch } from '../../src/simulation/match.ts';
import type { MatchEvent, MatchState } from '../../src/simulation/types.ts';
import { createClumsy } from '../simulation/clumsy.ts';
import { personIn, setUp } from '../simulation/bots.ts';
import { plainArena } from '../simulation/practice.ts';
import { withoutScreen } from './no_screen.ts';

const perSecond = cfg('game.simulation.stepsPerSecond');
const callOf = (player: string, good = 0.95, moment = 'past', row = 1): CloseCall =>
  ({ type: 'close-call', moment, player, past: ['foe'], of: 'runner', at: { x: 0, y: 0, z: 0 }, way: { x: 1, z: 0 }, good, row });

describe('what is made of a close call', () => {
  /** One close call a second for twenty minutes: far more than there ever are. */
  function plenty(player: string, good?: number): { step: number; size: Shown['size'] }[] {
    const chooser = createChooser({ people: ['her'], random: createRandom(4) });
    return Array.from({ length: 1200 }, (_, i) => (i + 1) * perSecond)
      .flatMap((step) => chooser.choose(step, [callOf(player, good)]).map(({ size }) => ({ step, size })));
  }
  const shortest = (shown: { step: number }[]) => Math.min(...shown.slice(1).map(({ step }, i) => (step - (shown[i]?.step ?? 0)) / perSecond));

  it('is not something every time, and the better ones are rarer', () => {
    const shown = plenty('her');
    const [small, good, great] = (['small', 'good', 'great'] as const).map((size) => shown.filter((each) => each.size === size)) as [typeof shown, typeof shown, typeof shown];
    expect(shortest(shown)).toBeGreaterThanOrEqual(cfg('excitement.show.small.restSeconds'));
    expect(shortest(great)).toBeGreaterThanOrEqual(cfg('excitement.show.great.restSeconds'));
    expect(great.length).toBeGreaterThan(0);
    expect(good.length).toBeGreaterThan(great.length);
    expect(small.length).toBeGreaterThan(good.length);
  });

  it('is only ever a small one for one that was not much, and for the other team', () => {
    for (const shown of [plenty('her', 0.5), plenty('foe')]) {
      expect(shown.length).toBeGreaterThan(5);
      expect(new Set(shown.map(({ size }) => size))).toEqual(new Set(['small']));
    }
    expect(plenty('her', 0.2), 'nothing to praise').toEqual([]);
  });

  it('builds up when she dodges again and again, whatever the luck, and then has a rest', () => {
    const chooser = createChooser({ people: ['her'], random: () => 1 });
    const sizes = [1, 2, 3, 4, 5].map((row) => chooser.choose((40 + row * 2) * perSecond, [callOf('her', 0.6, row > 1 ? 'weaving' : 'past', row)])[0]?.size);
    expect(sizes).toEqual([undefined, 'good', 'great', undefined, undefined]);
    const later = 40 + 6 + cfg('excitement.show.row.restSeconds') + 1;
    expect(chooser.choose(later * perSecond, [callOf('her', 0.6, 'weaving', 2)])[0]?.size).toBe('good');
  });

  it('does not waste a great one where only the dust of it may be seen', () => {
    let near = true;
    const chooser = createChooser({ people: ['her'], random: () => 0, isPlain: () => near });
    expect(chooser.choose(100 * perSecond, [callOf('her', 1, 'weaving', 3)])[0]?.size).toBe('good');
    near = false;
    expect(chooser.choose(102 * perSecond, [callOf('her', 1, 'weaving', 4)])[0]?.size, 'the next one has not had to wait').toBe('great');
  });

  it('is shown in spite of the rest when it is clearly better than the one before', () => {
    const chooser = createChooser({ people: ['her'], random: () => 0 });
    const shown = ([[100, 0.45], [102, 0.5], [104, 0.8]] as const).map(([at, good]) => chooser.choose(at * perSecond, [callOf('her', good)]).length);
    expect(shown).toEqual([1, 0, 1]);
  });
});

withoutScreen();

/** So that writing to it is an error. */
function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null) Object.values(Object.freeze(value)).forEach(frozen);
  return value;
}

describe('with all of it on', () => {
  const setup = setUp(plainArena(), 1004, 2, { secondsPerHalf: 70 });
  const her = personIn(setup);
  function start() {
    const match = createMatch(setup);
    const bots = createBots(setup, { people: [her], difficulty: 'easy', seed: 3 });
    const child = createClumsy(setup, her, 4);
    return { state: match.state, step: () => match.step({ ...bots.commands(match.state), [her]: child(match.state) }) };
  }
  function plain(): MatchState {
    const { state, step } = start();
    while (state.clock?.phase !== 'over') step();
    return state;
  }

  /** As play.ts does it. */
  function thrilling(calm: boolean, luck: number) {
    const { state, step } = start();
    const { arena } = setup;
    const camera = new PerspectiveCamera(40, 16 / 9);
    aimArenaCamera(camera, arena);
    camera.updateMatrixWorld();
    const show = createShow({ arena, camera, quality: 'high', myTeam: 'blue', settings: () => ({ effects: 1, calm }) });
    const heard: string[] = [];
    const audio = { play: (id: string) => void heard.push(id), stop: () => {}, setHype: () => {}, setLoudness: () => {} };
    const levels: number[] = [];
    const thrills = createThrills({ setup, myTeam: 'blue', people: [her], audio, show: () => show, ground: { setExcitement: (how) => void levels.push(how) }, luck });
    const stepper = createStepper(perSecond);
    let before = structuredClone(state);
    let slowest = 1;
    const over = () => state.clock?.phase === 'over';
    while (!over()) {
      slowest = Math.min(slowest, show.pace);
      const { steps, between } = stepper.advance(show.pace / 40);
      for (let i = 0; i < steps && !over(); i++) {
        before = frozen(structuredClone(state));
        const events = step();
        thrills.step(before, frozen(structuredClone(state)), frozen(events));
      }
      show.draw(before, state, between, 1 / 40);
      thrills.update(1 / 40);
    }
    show.dispose();
    return { state, heard, slowest, levels };
  }

  it('a match comes out the same, whatever is shown', () => {
    const usual = structuredClone(cfg('excitement.show'));
    // As much as there can be.
    setCfg('excitement.show.great', { from: 0, chance: 1, restSeconds: 6, notBeforeSeconds: 0 });
    setCfg('excitement.show.small', { from: 0, chance: 1, betterBy: 1, restSeconds: 1 });
    try {
      const without = plain();
      const lively = thrilling(false, 1);
      expect(lively.heard, 'or this shows nothing').toContain('close-call-great');
      expect(lively.slowest).toBeCloseTo(cfg('excitement.slow.speed'));
      expect(lively.state).toEqual(without);
      expect(Math.min(...lively.levels)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...lively.levels)).toBeLessThanOrEqual(1);

      const quiet = thrilling(true, 2);
      expect(quiet.slowest, 'nothing slows down in a calmer picture').toBe(1);
      expect(quiet.state).toEqual(without);
    } finally {
      setCfg('excitement.show', usual);
    }
  }, 60_000);
});

describe('the moves in a match', () => {
  const setup = setUp(plainArena(), 1);
  /** What the crowd does about this, and how much more exciting it is for it. */
  function after(...events: MatchEvent[]) {
    const { state } = createMatch(setup);
    const heard: string[] = [];
    const audio = { play: (id: string) => void heard.push(id), stop: () => {}, setHype: () => {}, setLoudness: () => {} };
    const show = { closeCall: () => {}, bigKick: () => {}, setExcitement: () => {} };
    const thrills = createThrills({ setup, myTeam: 'blue', people: [personIn(setup)], audio, show: () => show, ground: { setExcitement: () => {} }, luck: 1 });
    heard.length = 0;
    const was = thrills.now;
    thrills.step(structuredClone(state), state, events);
    return { heard, more: thrills.now - was };
  }
  const at = { x: 0, y: 0, z: 0 };
  const trick = (count: number, team = 'blue'): MatchEvent => ({ type: 'trick', move: 'dodge', player: `${team}-1`, team, count, points: 50, at });

  it('are cheered more the longer the combo, and a super most of all', () => {
    const [one, three, full, big] = [
      after(trick(1)), after(trick(3)), after({ type: 'hype-full', team: 'blue' }),
      after({ type: 'move', stage: 'act', move: 'mega-dunk', player: 'blue-1', at }),
    ];
    const none = after().more;
    expect([none, one.more, three.more, full.more, big.more]).toEqual([none, one.more, three.more, full.more, big.more].sort((a, b) => a - b));
    expect(one.more).toBeGreaterThan(none);
    expect(big.more).toBeGreaterThan(full.more);
    expect([one.heard, three.heard]).toEqual([[], ['crowd-wow']]);
  });

  it('of the others are nothing to cheer, but everybody holds their breath for a super', () => {
    expect(after(trick(4, 'red'), { type: 'hype-full', team: 'red' })).toEqual(after());
    expect(after({ type: 'move', stage: 'start', move: 'mega-dunk', player: 'red-1', at }).heard).toEqual(['crowd-gasp']);
  });
});
