import { resetCfg } from '../../content/config.ts';
import { handedOver } from '../../simulation/steering.ts';
import type { Command } from '../../simulation/types.ts';
import { startMatch } from '../start_match.ts';
import { commandsIn } from './commands.ts';
import { createRecorder } from './recorder.ts';
import type { Part, SavedGame } from './saved_game.ts';
import { putSetting, putSettings } from './settings_kept.ts';
import { momentsIn } from './track.ts';

export type Replayed =
  | { result: 'same' }
  /** The beginning of a long practice is not kept, and a match can only be played from its first step. */
  | { result: 'no-beginning' }
  /** `step` is the first one that is not as it was: the code has changed since. */
  | { result: 'different'; step: number; why: string };

/** The first step at which two parts are not the same. */
function difference(was: Part, now: Part, stepsPerSecond: number): { step: number; why: string } | undefined {
  const found: { step: number; why: string }[] = [];
  const text = (value: unknown) => JSON.stringify(value) ?? 'nothing';
  for (let i = 0; i < Math.max(was.events.length, now.events.length); i++) {
    const [then, today] = [was.events[i], now.events[i]];
    if (text(then) === text(today)) continue;
    found.push({ step: Math.min(then?.step ?? Infinity, today?.step ?? Infinity), why: `then ${text(then)}, now ${text(today)}` });
    break;
  }
  const [then, today] = [was, now].map(({ track }) => momentsIn(track, stepsPerSecond));
  const i = then?.findIndex((moment, at) => text(moment) !== text(today?.[at])) ?? -1;
  const moment = then?.[i];
  if (moment) found.push({ step: moment.step, why: 'somebody was in another place' });
  return found.sort((one, two) => one.step - two.step)[0];
}

/**
 * Plays a saved game again from the same recipe, settings and presses, and says whether everything still happens as it did.
 * With the settings of `now`, those that `cfg()` gives, it says from when a changed setting makes a difference. After that the
 * presses no longer fit what happens, so nothing more can be learned from them.
 * Settings are back as the files say afterwards, so do not use it in a page where somebody is playing.
 */
export function replay({ start, parts }: SavedGame, { settings: which = 'then' }: { settings?: 'then' | 'now' } = {}): Replayed {
  if (parts[0]?.from !== 1) return { result: 'no-beginning' };
  const { recipe, stepsPerSecond, settings } = start;
  try {
    if (which === 'then') putSettings(settings);
    const { match, others } = startMatch(recipe);
    const recorder = createRecorder(match.state, { people: recipe.people, stepsPerSecond });
    for (const part of parts) {
      const presses = recipe.people.map((id) => ({ id, list: commandsIn(part.commands[id] ?? {}) }));
      for (let step = part.from; step <= part.to; step++) {
        for (const change of part.changes ?? []) if (which === 'then' && change.step === step) putSetting(change.path, change.value);
        const pressed: Record<string, Command> = {};
        for (const { id, list } of presses) {
          const command = list[step - part.from];
          if (command) pressed[id] = command;
        }
        recorder.step(pressed, match.step({ ...others(match.state), ...handedOver(match.state, pressed) }));
      }
      const made = recorder.cut()?.();
      const found = made && difference(part, made, stepsPerSecond);
      if (found) return { result: 'different', ...found };
    }
    return { result: 'same' };
  } catch (error) {
    return { result: 'different', step: 0, why: String(error) };
  } finally {
    resetCfg();
  }
}
