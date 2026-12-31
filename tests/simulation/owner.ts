import { createRandom } from '../../src/core/random.ts';
import { cos, sin } from '../../src/core/trig.ts';
import type { Command, MatchSetup, MatchState } from '../../src/simulation/types.ts';

/**
 * Plays like a grown-up who knows the game: the owner in the match that he won 29 to 2 on easy (`node scripts/game.mjs 4`, and
 * docs/game/ai/ says how this was made from it). Beside the clumsy child, for seeing whether somebody good still has a match.
 */
export type Shots =
  /** A tap of 0.09 s, or held for 0.7 s and more, as in that match. */
  | 'as he did'
  /** Goes for the green stripe, which was not there yet, and is a little early or late. */
  | 'in the green';

/** Steps between two thoughts. Pass was pressed every 8 to 12 steps while he was after the ball. */
const THINKS = { from: 8, more: 5 };
const TAP = 5;
const still = (): Command => ({ move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false });

export function createOwner(setup: MatchSetup, player: string, seed: number, shots: Shots = 'as he did') {
  const random = createRandom(seed);
  const between = (from: number, to: number) => from + (to - from) * random();
  const team = setup.players.find(({ id }) => id === player)?.team ?? '';
  const way = setup.attacks[team]?.includes('right') ? 1 : -1;
  const goal = (way * setup.arena.pitch.length) / 2;
  let command = still();
  let nextIn = 0;
  /** What he is going to do with the ball he has. `aim` is degrees off straight at the other end. */
  let plan: { from: number; z: number; aim: number; held: number; throws: boolean; stick?: Command['move'] } | null = null;
  /** Steps that shoot is still held for. */
  let holding = 0;
  /** Steps until pass is let go. */
  let passing = 0;

  function makePlan() {
    const isTap = random() < 0.6;
    const green = Math.round(between(33, 48));
    return {
      // His shots came from 3 to 6.5 m, more of them from the bottom of the screen than from the top.
      from: between(3, 6.5), z: between(-3, 4.5), aim: between(-40, 40), throws: random() < 0.12,
      held: isTap ? TAP + Math.floor(random() * 2) : shots === 'in the green' ? green : Math.round(between(34, 50) * (random() < 0.2 ? 2 : 1)),
    };
  }

  const toward = (x: number, z: number) => {
    const away = Math.hypot(x, z) || 1;
    return { x: x / away, z: z / away };
  };

  return (state: MatchState): Command => {
    passing--;
    if (passing <= 0) command = { ...command, pass: false };
    const me = state.players.find(({ id }) => id === player);
    const [ball] = state.balls;
    if (!me || !ball || (state.clock && state.clock.phase !== 'play')) {
      plan = null;
      holding = 0;
      return (command = still());
    }
    const mine = me.ball !== null;
    if (holding > 0 && mine) {
      holding--;
      return { ...command, shoot: holding > 0 };
    }
    holding = 0;
    if (!mine) plan = null;
    if (--nextIn > 0) return { ...command, shoot: false };
    nextIn = THINKS.from + Math.floor(random() * THINKS.more);
    command = { ...still(), run: command.run && random() < 0.8 };

    const { x, z } = me.position;
    const foes = state.players.filter((each) => each.team !== team && each.role === 'player');
    if (mine) {
      plan ??= makePlan();
      const out = Math.hypot(goal - x, z * 0.5);
      const near = Math.min(9, ...foes.map(({ position }) => Math.hypot(position.x - x, position.z - z)));
      let move = toward(goal - way * plan.from * 0.7 - x, plan.z - z);
      // Steers round somebody in the way, to the side he is already on.
      const blocker = foes.find(({ position }) => (position.x - x) * way > 0 && Math.hypot(position.x - x, position.z - z) < 2.6 && Math.abs(position.z - z) < 1.3);
      if (blocker) move = toward(way * 0.7, z >= blocker.position.z ? 1 : -1);
      command.move = move;
      if (ball.held === 'hands' || (plan.throws && out < plan.from + 3)) {
        if (ball.held === 'hands') {
          if (out < 8 && shots === 'in the green') holding = plan.held;
          return (command = { ...command, move: toward(goal - x, -z), shoot: out < 8 });
        }
        return (command = { ...command, special: true });
      }
      if (out < plan.from || (near < 1.1 && out < 7.5)) {
        const angle = (plan.aim * Math.PI) / 180;
        command.move = { x: way * cos(angle), z: sin(angle) };
        holding = plan.held;
        return { ...command, shoot: true };
      }
      // Half of his presses with the ball had nobody to go to.
      if (random() < 0.08) passing = TAP;
      return (command = { ...command, pass: passing > 0 });
    }

    const { position, velocity, holder } = ball;
    const carrier = state.players.find(({ id }) => id === holder);
    if (carrier?.team === team) {
      // His keeper has it: up the pitch and to one side, asking for it.
      command.move = toward(position.x + way * 5 - x, (z > 0 ? 2.5 : -2.5) - z);
      if (random() < 0.1) passing = TAP;
      return (command = { ...command, pass: passing > 0 });
    }
    const away = Math.hypot(position.x - x, position.z - z);
    const seconds = Math.min(1, away / 7);
    command.move = toward(position.x + velocity.x * seconds - x, position.z + velocity.z * seconds - z);
    if (away > 3.5 && random() < 0.12) command.run = true;
    // Pressed again and again near whoever has it.
    if (carrier?.role === 'player' ? away < 2.1 : !carrier && away < 3.2 && random() < 0.25) passing = TAP;
    return (command = { ...command, pass: passing > 0 });
  };
}
