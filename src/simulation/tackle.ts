import { cfg } from '../content/config.ts';
import { headed, headingTo, turnBetween } from './aim.ts';
import { begin, type Runner } from './player.ts';

const across = (one: Runner['state'], two: { x: number; z: number }) => Math.hypot(one.position.x - two.x, one.position.z - two.z);

/**
 * Lunges the way they mean to go, or at whoever of the others has the ball if that is close and roughly that way. `harder` is for a
 * move, which goes on being one: beginning a tackle would end it.
 */
export function lunge(runner: Runner, heading: number, carriers: readonly Runner[], harder?: { speed: number; helpDistance: number }): void {
  const { helpCone, againSeconds } = cfg('game.tackle');
  const { speed, helpDistance } = harder ?? cfg('game.tackle');
  const { state } = runner;
  const [near] = carriers
    .map(({ state: { position } }) => ({ position, away: across(state, position), way: headingTo(state.position, position) }))
    .filter(({ away, way }) => away < helpDistance && Math.abs(turnBetween(heading, way)) < (helpCone * Math.PI) / 180)
    .sort((one, two) => one.away - two.away);
  const way = headed(near?.way ?? heading);
  if (!harder) begin(runner, 'tackle');
  runner.tackling = true;
  runner.tackleWait = againSeconds;
  runner.lunge = way;
  runner.push = { x: way.x * speed, z: way.z * speed };
  state.velocity.x += runner.push.x;
  state.velocity.z += runner.push.z;
}

/** Whether a tackle gets to somebody's ball: near enough to the ball or to them, and they have not just been tackled. */
export function reaches({ state }: Runner, carrier: Runner, ball: { x: number; z: number }): boolean {
  const { reach } = cfg('game.tackle');
  return carrier.safe <= 0
    && Math.abs(state.position.y - carrier.state.position.y) < cfg('game.player.height')
    && Math.min(across(state, ball), across(state, carrier.state.position)) < reach;
}

/** The one who lost the ball trips. Nobody can take it off either of them for a moment, or it would only go to and fro. */
export function trip(tackler: Runner, carrier: Runner): void {
  const { safeSeconds } = cfg('game.tackle');
  begin(carrier, 'stumble');
  carrier.safe = safeSeconds;
  tackler.safe = safeSeconds;
}
