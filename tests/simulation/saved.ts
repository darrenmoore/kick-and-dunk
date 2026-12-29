import type { Arena } from '../../src/content/arena.ts';
import { cfg } from '../../src/content/config.ts';
import { createRecorder } from '../../src/game/saved/recorder.ts';
import type { Part, SavedGame } from '../../src/game/saved/saved_game.ts';
import { watchSettings } from '../../src/game/saved/settings_kept.ts';
import { type Recipe, startMatch } from '../../src/game/start_match.ts';
import type { Command, MatchState } from '../../src/simulation/types.ts';
import { personIn, setUp } from './bots.ts';
import { createClumsy } from './clumsy.ts';

export function recipeFor(arena: Arena, seed: number, playersPerSide = 2, secondsPerHalf = 30): Recipe {
  const setup = setUp(arena, seed, playersPerSide, { secondsPerHalf });
  return { setup, people: [personIn(setup)], computer: { difficulty: 'easy', seed: seed + 1 } };
}

/** Plays a match by a recipe and keeps it, as the game does. The clumsy child has the buttons unless `press` says otherwise. */
export function playAndKeep(recipe: Recipe, { press, beforeStep = () => {}, longest = 60 * 60 * 10, cutEvery = 600 }: {
  press?: (state: MatchState) => Command;
  beforeStep?: (step: number) => void;
  longest?: number;
  cutEvery?: number;
} = {}): { game: SavedGame; state: MatchState } {
  const stepsPerSecond = cfg('game.simulation.stepsPerSecond');
  const settings = watchSettings();
  const { match, others } = startMatch(recipe);
  const [her = ''] = recipe.people;
  const hands = press ?? createClumsy(recipe.setup, her, recipe.setup.seed + 7);
  const recorder = createRecorder(match.state, { people: recipe.people, stepsPerSecond });
  const parts: Part[] = [];
  const cut = () => {
    const part = recorder.cut()?.();
    if (part) parts.push(part);
  };
  while (match.state.clock?.phase !== 'over' && match.state.tick < longest) {
    beforeStep(match.state.tick + 1);
    const commands = { ...others(match.state), [her]: hands(match.state) };
    recorder.step(commands, match.step(commands), settings.changes());
    if (match.state.tick % cutEvery === 0) cut();
  }
  cut();
  // Through text and back, because that is what happens to a file.
  const game = JSON.parse(JSON.stringify({
    version: 1, number: 1, id: 'test-game',
    start: { at: '2026-12-28T10:00:00.000Z', mode: 'match', recipe, cast: [], settings: settings.start, stepsPerSecond, keepSteps: 1e6 },
    parts,
  })) as SavedGame;
  return { game, state: match.state };
}
