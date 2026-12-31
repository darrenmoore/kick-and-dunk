import type { Command, MatchEvent, MatchState } from '../../simulation/types.ts';
import { createCommandRuns } from './commands.ts';
import type { Part, SavedEvent } from './saved_game.ts';
import type { SettingChange } from './settings_kept.ts';
import { createTrack, TRACK_EVERY } from './track.ts';

/** Thousandths are plenty to read. */
const SHORT = 1000;

function short(value: unknown): unknown {
  if (typeof value === 'number') return Math.round(value * SHORT) / SHORT;
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, short(each)]));
}

/**
 * Writes a match down, step by step. It only looks: nothing it is given is changed or kept hold of, except the events, which
 * nobody changes afterwards.
 */
export function createRecorder(state: MatchState, { people, stepsPerSecond }: { people: readonly string[]; stepsPerSecond: number }) {
  let from = state.tick + 1;
  let commands = people.map((id) => ({ id, runs: createCommandRuns() }));
  let events: SavedEvent[] = [];
  let changes: SettingChange[] = [];
  let track = createTrack(state, stepsPerSecond);
  /** As it was one step ago, because a kick uses it up. */
  const charges = state.players.map(({ charge }) => charge);
  if (state.tick % TRACK_EVERY === 0) track.add(state);

  return {
    /** Straight after each step, with what went in and what came out. */
    step(given: Readonly<Record<string, Command>>, happened: readonly MatchEvent[], changed: readonly Omit<SettingChange, 'step'>[] = []): void {
      const step = state.tick;
      for (const change of changed) changes.push({ step, ...change });
      for (const { id, runs } of commands) runs.add(given[id]);
      for (const event of happened) {
        const charge = event.type === 'kick' || event.type === 'throw' ? charges[state.players.findIndex(({ id }) => id === event.player)] : undefined;
        events.push(charge === undefined ? { step, ...event } : { step, ...event, charge });
      }
      state.players.forEach(({ charge }, i) => void (charges[i] = charge));
      if (step % TRACK_EVERY === 0) track.add(state);
    },
    /**
     * Ends this part and begins the next. That takes no time. Working out what the part looks like in the file does take a
     * moment, and waits until what comes back is called.
     */
    cut(): (() => Part) | undefined {
      const to = state.tick;
      if (to < from) return undefined;
      const done = { from, to, commands, events, changes, track, score: { ...state.score } };
      from = to + 1;
      commands = people.map((id) => ({ id, runs: createCommandRuns() }));
      events = [];
      changes = [];
      track = createTrack(state, stepsPerSecond);
      return () => ({
        from: done.from,
        to: done.to,
        score: done.score,
        commands: Object.fromEntries(done.commands.map(({ id, runs }) => [id, runs.pack()])),
        ...(done.changes.length ? { changes: done.changes } : {}),
        events: done.events.map((event) => short(event) as SavedEvent),
        track: done.track.pack(),
      });
    },
  };
}
export type Recorder = ReturnType<typeof createRecorder>;
