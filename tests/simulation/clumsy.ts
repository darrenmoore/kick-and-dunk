import { createRandom } from '../../src/core/random.ts';
import type { Command, MatchSetup, MatchState } from '../../src/simulation/types.ts';

/**
 * Stands in for an eight-year-old who has just learnt the buttons: a few decisions a second, always a bit late, straight at
 * things with the arrow keys, and too many presses. It is not meant to be good, only to be the same every time. `mashes` is the
 * same child who presses shoot again and again for as long as she has the ball.
 */
export function createClumsy(setup: MatchSetup, player: string, seed: number, mashes = false) {
  const random = createRandom(seed);
  const team = setup.players.find(({ id }) => id === player)?.team ?? '';
  const way = setup.attacks[team]?.includes('right') ? 1 : -1;
  let command: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
  let nextIn = 0;
  let mashing = 0;
  const arrow = (value: number) => (Math.abs(value) < 0.5 ? 0 : Math.sign(value));

  const mash = (state: MatchState): Command => {
    const has = state.players.find(({ id }) => id === player)?.ball != null;
    mashing = has ? mashing + 1 : 0;
    return has ? { ...command, shoot: mashing % 16 < 8 } : command;
  };

  const decide = (state: MatchState): Command => {
    if (--nextIn > 0) return command;
    // Between a fifth and nearly half a second.
    nextIn = 12 + Math.floor(random() * 15);
    const me = state.players.find(({ id }) => id === player);
    const [ball] = state.balls;
    if (!me || !ball) return command;
    const goal = { x: (way * setup.arena.pitch.length) / 2, z: 0 };
    const mine = me.ball !== null;
    const to = mine ? goal : ball.position;
    const [x, z] = [to.x - me.position.x, to.z - me.position.z];
    const away = Math.hypot(x, z);
    const lost = random() < 0.12;
    const move = lost ? { x: arrow(random() * 3 - 1.5), z: arrow(random() * 3 - 1.5) } : { x: arrow(x), z: arrow(z) };
    const inHands = ball.held === 'hands';
    command = {
      move,
      pass: mine ? random() < 0.04 : random() < (ball.holder && away < 2.5 ? 0.5 : 0.08),
      // Holds it down until the next thought, so shots are charged by luck.
      shoot: mine ? random() < (away < 8 ? 0.6 : 0.12) : random() < 0.06,
      special: mine && !inHands && random() < (away < 7 ? 0.18 : 0.05),
      // Now and then, whether it is any use or not.
      run: random() < 0.25,
    };
    return command;
  };
  return mashes ? (state: MatchState) => (decide(state), mash(state)) : decide;
}

