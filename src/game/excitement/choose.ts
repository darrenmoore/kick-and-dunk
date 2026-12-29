import { cfg } from '../../content/config.ts';
import type { Random } from '../../core/random.ts';
import type { CloseCall } from '../../simulation/excitement/moment.ts';

export type Size = 'small' | 'good' | 'great';
/** A close call that will be made something of. */
export interface Shown { call: CloseCall; size: Size }

const isMoment = (id: string): id is keyof ReturnType<typeof often> => Object.hasOwn(often(), id);
const often = () => cfg('excitement.often');

/**
 * Not every time: if it is always there, it is nothing. One by itself has a rest and a chance, better ones more often. Dodges in a
 * row build up instead: the second is always shown, and the third is a great one. The luck is not the match's own, so nothing here
 * can change a result.
 */
export function createChooser({ people, random, isPlain = () => false }: {
  /** Whom persons play, by id. The others get the small ones only. */
  people: readonly string[];
  random: Random;
  /** Whether it is where nothing bright may be. A great one would be wasted there. */
  isPlain?(call: CloseCall): boolean;
}) {
  /** The last one of each size, for each person, and for everybody else together. */
  const last = new Map<string, { step: number; good: number }>();
  /** For each person, the step on which a row of dodges got as far as it goes. */
  const finished = new Map<string, number>();
  const perSecond = () => cfg('game.simulation.stepsPerSecond');
  const since = (step: number, who: string, size: Size | 'any') => (step - (last.get(`${who} ${size}`)?.step ?? -Infinity)) / perSecond();

  /** The second dodge of a row and all after it. */
  function inRow(step: number, who: string, call: CloseCall): Size | undefined {
    const { greatFrom, greatRestSeconds, apartSeconds } = cfg('excitement.show.row');
    // On top of each other they would be one big mess.
    if (since(step, who, 'any') < apartSeconds) return undefined;
    if (call.row < greatFrom || isPlain(call)) return 'good';
    finished.set(who, step);
    return since(step, who, 'great') >= greatRestSeconds ? 'great' : 'good';
  }

  /** One by itself. */
  function alone(step: number, who: string, call: CloseCall): Size | undefined {
    const mine = who !== '';
    const { from, chance, betterBy, restSeconds } = cfg(mine ? 'excitement.show.small' : 'excitement.show.others');
    if (call.good < from) return undefined;
    const waited = since(step, who, 'any');
    const { by, afterSeconds } = cfg('excitement.show.clearlyBetter');
    const better = mine && waited >= afterSeconds && call.good >= (last.get(`${who} any`)?.good ?? 0) + by;
    if (waited < restSeconds && !better) return undefined;
    const luck = random();
    const usual = isMoment(call.moment) ? often()[call.moment] : 1;
    if (luck > (chance + betterBy * call.good) * usual) return undefined;

    const big = (size: 'good' | 'great') => {
      const { from: enough, chance: likely, restSeconds: rest, notBeforeSeconds } = cfg(`excitement.show.${size}`);
      return mine && call.good >= enough && step >= notBeforeSeconds * perSecond() && since(step, who, size) >= rest && random() < likely;
    };
    return !isPlain(call) && big('great') ? 'great' : big('good') ? 'good' : 'small';
  }

  return {
    /** What to show of what was found in one step: at most one for each person, and one for all the others. */
    choose(step: number, calls: readonly CloseCall[]): Shown[] {
      const best = new Map<string, CloseCall>();
      for (const call of calls) {
        const who = people.includes(call.player) ? call.player : '';
        const known = best.get(who);
        if (!known || call.row > known.row || (call.row === known.row && call.good > known.good)) best.set(who, call);
      }
      return [...best].flatMap(([who, call]): Shown[] => {
        // After a whole row it is quiet for a while.
        if ((step - (finished.get(who) ?? -Infinity)) / perSecond() < cfg('excitement.show.row.restSeconds')) return [];
        const size = who !== '' && call.row > 1 ? inRow(step, who, call) : alone(step, who, call);
        if (!size) return [];
        for (const each of ['any', size, ...(size === 'great' ? ['good'] : [])]) last.set(`${who} ${each}`, { step, good: call.good });
        return [{ call, size }];
      });
    },
  };
}
