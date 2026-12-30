import { afterEach, describe, expect, it } from 'vitest';
import { cfg, resetCfg } from '../../src/content/config.ts';
import { createBots } from '../../src/simulation/ai/bot.ts';
import { type Level, numbersOf, skillOf } from '../../src/simulation/ai/numbers.ts';
import { createMatch } from '../../src/simulation/match.ts';
import { momentCalled } from '../../src/simulation/moves/moments.ts';
import type { MatchEvent, MatchSetup } from '../../src/simulation/types.ts';
import { playMatch, setUp, withoutMoves } from './bots.ts';
import { launch, only, plainArena, practice, put, types } from './practice.ts';

const arena = plainArena();
afterEach(resetCfg);

const buttonOf = (id: string) => momentCalled(cfg('moves')[id]?.moment ?? '');

/** Every move that red starts against the clumsy child, with when. */
function movesOfRed(difficulty: Level, { matches = 2, favourite }: { matches?: number; favourite?: string } = {}) {
  const seen: { move: string; at: number }[] = [];
  for (let seed = 1; seed <= matches; seed++) {
    const setup: MatchSetup = { ...setUp(arena, seed, 2, { secondsPerHalf: 90 }), ...(favourite ? { favourites: { 'red-1': favourite } } : {}) };
    playMatch(setup, difficulty, 'clumsy', ({ tick }, events) => {
      for (const event of events) if (event.type === 'move' && event.stage === 'start' && event.player === 'red-1') seen.push({ move: event.move, at: seed * 1000 + tick / 60 });
    });
  }
  return seen;
}
/** Those that somebody chooses to do against her, and not what a throw at the hoop turns into, or a ball in the air. */
const chosen = (seen: { move: string; at: number }[]) => seen.filter(({ move }) => {
  const moment = buttonOf(move);
  return moment && !moment.bots && !moment.super;
});

describe('the moves of the computer', () => {
  it('never come one right after the other', { timeout: 60_000 }, () => {
    for (const level of ['easy', 'hard'] as const) {
      const seen = chosen(movesOfRed(level, { favourite: 'wall-run' }));
      expect(seen.length).toBeGreaterThan(3);
      const gaps = seen.slice(1).map(({ at }, i) => at - (seen[i]?.at ?? 0));
      expect(Math.min(...gaps)).toBeGreaterThan(skillOf(numbersOf(level)).reactions.trickAgainSeconds * 0.69);
    }
  });

  it('show for a moment what is coming, longer on easy', { timeout: 60_000 }, () => {
    const shown = (difficulty: Level) => {
      const times: number[] = [];
      for (let seed = 1; seed <= 2; seed++) {
        const setup: MatchSetup = { ...setUp(arena, seed, 2, { secondsPerHalf: 90 }), favourites: { 'red-1': 'rainbow-flick' } };
        const match = createMatch(setup);
        const bots = createBots(setup, { people: [], difficulty, seed });
        let telling = 0;
        while (match.state.clock?.phase !== 'over') {
          const events = match.step(bots.commands(match.state));
          if (only(events, 'move').some(({ move, stage, player }) => move === 'rainbow-flick' && stage === 'start' && player === 'red-1')) times.push(telling / 60);
          telling = bots.notes()['red-1'] === 'about to do a trick' ? telling + 1 : 0;
        }
      }
      return times;
    };
    for (const level of ['easy', 'hard'] as const) {
      const times = shown(level);
      expect(times.length).toBeGreaterThan(0);
      expect(Math.min(...times)).toBeGreaterThan(skillOf(numbersOf(level)).reactions.tellSeconds * 0.8);
    }
    expect(skillOf(numbersOf('easy')).reactions.tellSeconds).toBeGreaterThan(skillOf(numbersOf('hard')).reactions.tellSeconds);
  });

  it('are more often the one that somebody likes best', { timeout: 60_000 }, () => {
    const often = (seen: { move: string }[], move: string) => seen.filter((each) => each.move === move).length;
    const [usual, some] = [movesOfRed('medium', { matches: 3 }), ['rainbow-flick', 'dodge', 'wall-run']];
    const asUsual = some.reduce((sum, move) => sum + often(usual, move), 0);
    const asFavourite = some.reduce((sum, move) => sum + often(movesOfRed('medium', { matches: 3, favourite: move }), move), 0);
    expect(asFavourite).toBeGreaterThan(asUsual * 1.5 + 3);
  });

  it('use a super that they have earned, but her friends leave hers to her', { timeout: 60_000 }, () => {
    const supers: string[] = [];
    // They have to be near enough to the goal for it, which is luck.
    for (let seed = 1; seed <= 3; seed++) {
      const setup = setUp(arena, seed, 3, { secondsPerHalf: 90 });
      const match = createMatch(setup);
      const bots = createBots(setup, { people: ['blue-1'], difficulty: 'hard', seed });
      while (match.state.clock?.phase !== 'over' && match.state.tick < 60 * 60) {
        for (const hype of Object.values(match.state.hype)) hype.full = 1;
        for (const event of match.step(bots.commands(match.state))) {
          if (event.type === 'move' && event.stage === 'start' && buttonOf(event.move)?.super) supers.push(event.player.split('-')[0] ?? '');
        }
      }
    }
    expect(supers.length).toBeGreaterThan(0);
    expect(new Set(supers)).toEqual(new Set(['red']));
  });

  it('are none at all in a match without moves', () => {
    const events: MatchEvent[] = [];
    playMatch(withoutMoves(setUp(arena, 4, 2, { secondsPerHalf: 40 })), 'hard', null, (_, now) => void events.push(...now));
    expect(types(events)).not.toContain('move');
    expect(types(events)).not.toContain('knock');
  });
});

describe('running into a high ball', () => {
  /** Ann runs to the right, and the ball comes down in front of her, last touched by somebody. */
  function meet(change: Partial<MatchSetup> = {}, lastTouch: string | null = null) {
    const game = practice({
      players: [{ id: 'ann', team: 'blue', role: 'player' }, { id: 'kim', team: 'blue', role: 'keeper' }, { id: 'lee', team: 'red', role: 'keeper' }],
      attacks: { blue: ['right'], red: ['left'] }, moves: { blue: cfg('tricks.usual'), red: [] }, ...change,
    });
    launch(game, { x: 0.9, y: 2.2, z: 0 }, { x: 0, y: 0, z: 0 });
    put(game, 0, 0, 'right');
    game.ball.lastTouch = lastTouch;
    return { ...game, events: game.play(0.4, { move: { x: 0.5, z: 0 } }) };
  }

  it('knocks it on, up and the way she runs, and it is hers', () => {
    const { ball, events } = meet();
    const [knock] = only(events, 'knock');
    expect(knock).toMatchObject({ player: 'ann' });
    expect(ball.lastTouch).toBe('ann');
    expect(ball.position.x).toBeGreaterThan(knock?.at.x ?? Infinity);
    expect(ball.position.y).toBeGreaterThan(knock?.at.y ?? Infinity);
  });

  it('does not spoil what her own keeper throws her', () => {
    expect(types(meet({}, 'kim').events)).not.toContain('knock');
  });

});
