import type { Command } from '../../simulation/types.ts';
import { createRuns, type Runs, wordsIn } from './runs.ts';

/**
 * What one person asked for, step after step: a line for each part of a Command, by its dotted path, such as `move.x`. It is
 * made from whatever a command holds, so a new button is kept without a change here.
 */
export type PackedCommands = Readonly<Record<string, string>>;

/** For a step in which a command did not have this part, or there was no command. */
const NOTHING = '-';

const isGroup = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Exactly the same number comes back. JSON would forget which side of nothing a zero is on, and that can turn her round. */
const wordFor = (value: unknown) => (Object.is(value, -0) ? '-0' : String(value));
const valueOf = (word: string) => (word === 'true' ? true : word === 'false' ? false : Number(word));

export function createCommandRuns() {
  const columns = new Map<string, Runs>();
  let steps = 0;

  function add(value: unknown, path: string): void {
    if (isGroup(value)) {
      for (const key in value) add(value[key], path ? `${path}.${key}` : key);
      return;
    }
    let column = columns.get(path);
    if (!column) {
      columns.set(path, column = createRuns());
      column.add(NOTHING, steps - 1);
    }
    column.add(wordFor(value));
  }

  return {
    add(command: Command | undefined): void {
      steps++;
      if (command) add(command, '');
      for (const column of columns.values()) column.add(NOTHING, steps - column.length);
    },
    pack: (): PackedCommands => Object.fromEntries([...columns].map(([path, column]) => [path, column.text()])),
  };
}

function isCommand(value: unknown): value is Command {
  return isGroup(value) && isGroup(value.move) && typeof value.move.x === 'number' && typeof value.move.z === 'number';
}

/** One for each step. None for a step without a command. */
export function commandsIn(packed: PackedCommands): (Command | undefined)[] {
  const made: Record<string, unknown>[] = [];
  for (const [path, text] of Object.entries(packed)) {
    const keys = path.split('.');
    const last = keys.pop() ?? '';
    wordsIn(text).forEach((word, i) => {
      let at = (made[i] ??= {});
      if (word === NOTHING) return;
      for (const key of keys) {
        const next = at[key];
        at = isGroup(next) ? next : (at[key] = {} as Record<string, unknown>);
      }
      at[last] = valueOf(word);
    });
  }
  return made.map((each) => (isCommand(each) ? each : undefined));
}

/** The buttons that are down in a command, whatever they are called. */
export const buttonsIn = (command: Command): string[] => Object.entries(command).flatMap(([name, value]) => (value === true ? [name] : []));
