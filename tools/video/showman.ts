import { createRandom } from '../../src/core/random.ts';
import type { AnyButton, Command, MatchState } from '../../src/simulation/types.ts';

/**
 * Does nearly everything a hint offers, a little late, and never waits with a super. Runs to a star or a present.
 * `forGold` keeps the ball in the middle until the hoops turn to gold, because they only do when nobody has scored for a while, and then throws and dunks.
 */
export function showman(hands: (s: MatchState) => Command, me: string, seed: number, forGold = false) {
  const random = createRandom(seed);
  const seen = new Map<string, number>();
  let gold: 'waits' | 'goes' = forGold ? 'waits' : 'goes';
  let next: { button: AnyButton; at: number } | null = null;
  return (state: MatchState): Command => {
    const usual = hands(state);
    const her = state.players.find(({ id }) => id === me);
    if (!her) return usual;
    const { surprise } = state;
    if (surprise?.id === 'golden-hoops' && surprise.stage === 'here') gold = 'goes';
    if (surprise?.at && state.clock?.phase === 'play') {
      return { ...usual, move: { x: surprise.at.x - her.position.x, z: surprise.at.z - her.position.z }, run: true, shoot: false, special: false };
    }
    if (forGold && her.ball !== null) {
      // Slowly round the middle, away from whoever comes.
      const angle = state.tick / 50;
      if (gold === 'waits') return { move: { x: Math.cos(angle) * 1.5 - her.position.x, z: Math.sin(angle) * 2.5 - her.position.z }, pass: false, shoot: false, special: false, run: state.tick % 60 < 30 };
      // Hoops are for hands. Pressed again and again, because holding it is one press.
      if (state.balls[0]?.held === 'feet' && !next && !her.can.special) return { ...usual, shoot: false, special: state.tick % 10 < 4 };
    }
    if (gold === 'waits') return { ...usual, shoot: false, special: false };
    if (!next) for (const button of ['special', 'shoot', 'run', 'pass'] as const) {
      const move = her.can[button];
      // The full bar is for the Mega Dunk.
      if (!move || (forGold && move === 'rocket-kick')) continue;
      const last = seen.get(move) ?? -999;
      if (state.tick - last < 40) continue;
      seen.set(move, state.tick);
      if (random() > (/mega|rocket|bicycle|header|give-and-go/.test(move) ? 1 : /flick|dodge|slam/.test(move) ? 0.8 : 0.4)) continue;
      next = { button, at: state.tick + Math.round((her.ball === null ? 3 : 8) + random() * 8) };
      break;
    }
    if (!next || state.tick < next.at) return usual;
    if (state.tick > next.at + 6) { next = null; return usual; }
    return { ...usual, shoot: usual.shoot && her.charge > 0, [next.button]: state.tick > next.at };
  };
}
