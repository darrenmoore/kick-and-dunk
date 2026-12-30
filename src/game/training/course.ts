import { cfg } from '../../content/config.ts';
import { move, moveIds } from '../../content/lookup.ts';
import { momentCalled } from '../../simulation/moves/moments.ts';
import type { AnyButton, Command } from '../../simulation/types.ts';
import { type Attempt, type Circumstances, createAttempt, STILL } from './attempt.ts';
import { createFirstStep, firstSteps } from './first_steps.ts';
import { createTurns, STARS, type Standing } from './turns.ts';

/** Something the coach can teach. */
export interface Lesson {
  id: string;
  name: string;
  group: string;
  /** What the coach says before it, and the two words beside the button. */
  tell: string;
  hint: string;
  /** What the card with her three stars says. */
  cheer: string;
  button: AnyButton;
}

export const FIRST_STEPS = 'First steps';

/** Every lesson, in the order in which they are best learnt. A move that has no words in training.json has none. */
export function lessons(): Lesson[] {
  const steps = Object.entries(cfg('training.firstSteps')).flatMap(([id, { name, hint, tell, cheer }]) => {
    const step = firstSteps[id];
    return step ? [{ id, name, hint, tell, cheer, group: FIRST_STEPS, button: step.button }] : [];
  });
  const moves = Object.entries(cfg('training.moves')).flatMap(([id, { group, tell, cheer }]) => {
    const button = moveIds().includes(id) ? momentCalled(move(id).moment)?.button : undefined;
    return button ? [{ id, group, tell, cheer, button, name: move(id).name, hint: move(id).hint }] : [];
  });
  return [...steps, ...moves];
}
export const lessonCalled = (id: string | null): Lesson | undefined => lessons().find((each) => each.id === id);
/** What comes after it. Nothing after the last. */
export const lessonAfter = (id: string): Lesson | undefined => lessons()[lessons().findIndex((each) => each.id === id) + 1];

/** `watch` is the coach showing how, `try` is up to her, and `done` is all her stars. */
export type Phase = 'watch' | 'try' | 'done';

/**
 * One lesson from start to finish, without a screen: somebody shows it, she does it three times, the last time with everybody awake, and whoever
 * misses it a few times running sees it again. `attempt` is what is being played, and becomes another one after each go. `goes` is how often she has to
 * do it, for somebody who only wants to see it done once.
 */
export function createCourse({ id }: Lesson, { arena, cast, seed, goes: enough = STARS }: Pick<Circumstances, 'arena' | 'cast' | 'seed'> & { goes?: number }) {
  const turns = createTurns();
  let phase: Phase = 'watch';
  let misses = 0;
  let sinceShown = 0;
  let goes = 0;
  let attempt = next();

  function next(): Attempt {
    turns.begin();
    sinceShown = 0;
    // For the last star he walks about, so that she has to see the moment for herself.
    const isLast = phase === 'try' && turns.stars > 0 && turns.stars === enough - 1;
    const circumstances: Circumstances = { arena, cast, seed: seed + goes++, defender: isLast ? 'walks' : 'stands', keeper: isLast ? 'easy' : undefined };
    const byHand = phase !== 'watch';
    return firstSteps[id] ? createFirstStep(id, circumstances, { byHand }) : createAttempt(id, circumstances, { byHand });
  }

  return {
    get attempt() { return attempt; },
    get phase() { return phase; },
    get stars() { return turns.stars; },
    get standing(): Standing { return phase === 'watch' ? (attempt.hasStarted ? 'done' : 'soon') : turns.standing; },
    /** What the one in blue does this step, if this is what a person holds down. */
    command: (hers: Command): Command => (phase === 'try' ? hers : STILL),
    /** How fast time goes just now, from 0 to 1. */
    pace(): number {
      if (phase === 'try') return turns.pace(attempt);
      // Slowly until it is hit or let go, which is what there is to see.
      return phase === 'watch' && attempt.her.move && attempt.her.move.through < 1 ? cfg('training.pace.whileShown') : 1;
    },
    /** After each step of `attempt`. */
    stepped(): void {
      if (phase === 'done') return;
      if (phase === 'watch') {
        if (!attempt.hasStarted || attempt.her.move) return;
        sinceShown += 1 / cfg('game.simulation.stepsPerSecond');
        if (sinceShown < cfg('training.seconds.after')) return;
        phase = 'try';
        attempt = next();
        return;
      }
      const went = turns.stepped(attempt);
      if (!went) return;
      misses = went === 'missed' ? misses + 1 : 0;
      if (turns.stars >= enough) {
        phase = 'done';
        return;
      }
      if (misses >= cfg('training.showAgainAfter')) {
        misses = 0;
        phase = 'watch';
      }
      attempt = next();
    },
  };
}
export type Course = ReturnType<typeof createCourse>;
