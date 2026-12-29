import { createRandom } from '../../src/core/random.ts';
import type { AnyButton, Command, MatchState } from '../../src/simulation/types.ts';

/** Does nearly everything a hint offers, a little late, and never waits with a super. */
export function showman(hands: (s: MatchState) => Command, me: string, seed: number) {
  const random = createRandom(seed);
  const seen = new Map<string, number>();
  let next: { button: AnyButton; at: number } | null = null;
  return (state: MatchState): Command => {
    const usual = hands(state);
    const her = state.players.find(({ id }) => id === me);
    if (!her) return usual;
    if (!next) for (const button of ['special', 'shoot', 'run', 'pass'] as const) {
      const move = her.can[button];
      if (!move) continue;
      const last = seen.get(move) ?? -999;
      if (state.tick - last < 40) continue;
      seen.set(move, state.tick);
      if (random() > (/mega|rocket|bicycle|header/.test(move) ? 1 : /flick|dodge|slam/.test(move) ? 0.8 : 0.4)) continue;
      next = { button, at: state.tick + Math.round((her.ball === null ? 3 : 8) + random() * 8) };
      break;
    }
    if (!next || state.tick < next.at) return usual;
    if (state.tick > next.at + 6) { next = null; return usual; }
    return { ...usual, shoot: usual.shoot && her.charge > 0, [next.button]: state.tick > next.at };
  };
}
