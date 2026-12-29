import { createRandom } from '../../src/core/random.ts';
import type { AnyButton, Command, MatchState } from '../../src/simulation/types.ts';

/** Steps. Somebody who sees a hint light up needs so long to press, and then holds it down for a moment. */
const LATE = { from: 12, more: 18 };
const HOLDS = 6;
/** How often they notice. A super is hard to miss. */
const NOTICES = { usual: 0.3, special: 0.45 };

/**
 * The same hands, but now and then they do what a hint says, a bit late, as somebody does who has learnt the moves. A run after a pass and a
 * header are over sooner than they can read, so for those they press when they expect it.
 */
export function knowingMoves(hands: (state: MatchState) => Command, player: string, seed: number): (state: MatchState) => Command {
  const random = createRandom(seed);
  const seen = new Map<AnyButton, { move: string; at: number }>();
  let next: { button: AnyButton; move: string; at: number } | null = null;

  return (state) => {
    const usual = hands(state);
    const me = state.players.find(({ id }) => id === player);
    if (!me) return usual;
    for (const button of ['special', 'shoot', 'run', 'pass'] as const) {
      const move = me.can[button];
      if (!move) continue;
      const known = seen.get(button);
      const isNew = known?.move !== move || state.tick - known.at > 30;
      seen.set(button, { move, at: state.tick });
      if (!isNew || next || random() > (button === 'special' ? NOTICES.special : NOTICES.usual)) continue;
      const isShort = me.ball === null;
      next = { button, move, at: state.tick + Math.round((LATE.from + random() * LATE.more) * (isShort ? 0.4 : 1)) };
    }
    if (!next || state.tick < next.at) return usual;
    // Whatever it would do by now: they are a bit late.
    if (state.tick > next.at + HOLDS) next = null;
    else return { ...usual, shoot: usual.shoot && me.charge > 0, [next.button]: state.tick > next.at };
    return usual;
  };
}
