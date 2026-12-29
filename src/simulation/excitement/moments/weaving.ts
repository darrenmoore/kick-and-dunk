import { cfg } from '../../../content/config.ts';
import type { Moment } from '../moment.ts';

/** The ones that make a weave. */
const PARTS = ['past', 'missed', 'turn'];

/** One dodge after another, past two of them or past the same one twice. `row` says how many it is by now. */
export const weaving: Moment = {
  id: 'weaving',
  find({ now, calls }) {
    const { withinSeconds, apartSeconds, atLeast } = cfg('excitement.moments.weaving');
    const perSecond = cfg('game.simulation.stepsPerSecond');
    const parts = calls.filter(({ call }) => PARTS.includes(call.moment) && call.good >= atLeast);
    return parts.filter(({ step }) => step === now.tick).flatMap(({ call }) => {
      const row: typeof parts = [];
      for (const part of parts.filter((each) => each.call.player === call.player)) {
        const last = row.at(-1);
        if (last && part.step - last.step > withinSeconds * perSecond) row.length = 0;
        // A tackle that missed and running past whoever did it are one and the same trick.
        const same = row.some(({ step, call: { past } }) => part.step - step < apartSeconds * perSecond && past.some((id) => part.call.past.includes(id)));
        if (!same) row.push(part);
      }
      if (row.length < 2 || row.at(-1)?.step !== now.tick) return [];
      const average = row.reduce((sum, { call: { good } }) => sum + good, 0) / row.length;
      return [{ ...call, past: [...new Set(row.flatMap(({ call: { past } }) => past))], good: Math.min(1, 0.3 + 0.12 * row.length + 0.45 * average), row: row.length }];
    });
  },
};
