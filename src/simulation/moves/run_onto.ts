import { cfg } from '../../content/config.ts';
import { headingTo, turnBetween } from '../aim.ts';
import { heading, type Runner } from '../player.ts';
import type { Command } from '../types.ts';
import { createChase } from './chase.ts';
import { apart } from './places.ts';
import type { Rule } from './rule.ts';

/** Turned this far from how the stick was, it is no longer how it was. Radians. */
const CHANGED = 0.35;

/** She does not brake as she gets the ball, but slows down little by little, as after a boost pad. */
function keepSpeed({ push, state: { velocity } }: Runner): void {
  const speed = Math.hypot(velocity.x, velocity.z);
  const more = Math.max(0, 1 - cfg('game.player.runSpeed') / Math.max(0.1, speed));
  push.x = velocity.x * more;
  push.z = velocity.z * more;
}

/** Wall Run: rushes to where the ball she passed will be, and takes it in her stride. It ends when anybody has it. */
export const runOnto: Rule = (stage) => {
  const { me, balls, worked, command: { move: atPress } } = stage;
  const { letGoDegrees, letGoSeconds, countsFrom } = cfg('tricks.passed');
  const ball = balls.find(({ state: { id } }) => id === me.passed?.ball);
  if (!ball) return { isOver: () => true };
  const chase = createChase(stage, ball);
  let against = 0;
  // A true bounce runs on ahead of her, and she after it. Brought back to her it would be at her feet before she has gone anywhere.
  const isWallPass = ball.wallPass !== null;
  ball.wallPass = null;

  /** She points somewhere else, and not only still the way she passed. */
  function turnsAway(command: Command): boolean {
    const { move } = command;
    const to = chase.to();
    if (!to || Math.hypot(move.x, move.z) < 0.3) return false;
    const isSame = Math.hypot(atPress.x, atPress.z) > 0.3 && Math.abs(turnBetween(heading(me, { ...command, move: atPress }), heading(me, command))) < CHANGED;
    return !isSame && Math.abs(turnBetween(heading(me, command), headingTo(me.state.position, to))) > (letGoDegrees * Math.PI) / 180;
  }

  return {
    steer(command, dt) {
      against = turnsAway(command) ? against + dt : 0;
      // Off a wall right in front of her it would go through her feet before she may take it.
      if (ball.offWall && ball.letGo?.player === me.state.id) ball.letGo = null;
      return chase.steer();
    },
    isOver() {
      const { held, live, lastTouch } = ball.state;
      const hasIt = me.state.ball === ball.state.id;
      // Metres from where she passed it. Standing at a wall and pressing pass again and again must not fill the bar.
      if (hasIt && ball.offWall && apart(ball.from, me.state.position) >= countsFrom) worked();
      if (hasIt) keepSpeed(me);
      if (hasIt || held !== 'free' || !live || lastTouch !== me.state.id) return true;
      if (against < letGoSeconds) return false;
      // She has thought better of it, so it comes to her after all.
      if (isWallPass) ball.wallPass = ball.offWall ? 'back' : 'there';
      return true;
    },
    to: chase.to,
  };
};
