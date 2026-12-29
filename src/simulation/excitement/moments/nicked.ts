import { cfg } from '../../../content/config.ts';
import { against, byId, canStop, far, type Moment, onGround, share, wayOf } from '../moment.ts';

/** Getting to a loose ball just before somebody else. */
export const nicked: Moment = {
  id: 'nicked',
  find({ before, now, events }) {
    const { near, coming } = cfg('excitement.moments.nicked');
    return events.flatMap((event) => {
      if (event.type !== 'control' && event.type !== 'catch') return [];
      const runner = byId(now, event.player);
      const loose = before.balls.find(({ id }) => id === event.ball);
      // Her own pass off a wall is not a race.
      if (!runner || loose?.held !== 'free' || loose.lastTouch === runner.id) return [];
      const [beaten] = against(now, runner).filter(canStop).flatMap((other) => {
        const away = far(other.position, event.at);
        const { x, z } = other.velocity;
        const towards = away > 0 ? ((event.at.x - other.position.x) * x + (event.at.z - other.position.z) * z) / away : 0;
        return away < near && towards > coming ? [{ id: other.id, away }] : [];
      }).sort((one, two) => one.away - two.away);
      if (!beaten) return [];
      const speed = Math.hypot(runner.velocity.x, runner.velocity.z);
      const good = 0.25 + 0.45 * share(beaten.away, near, cfg('game.player.gatherReach')) + 0.3 * share(speed, 2, cfg('game.player.sprintSpeed'));
      return [{ of: 'runner', player: runner.id, past: [beaten.id], at: onGround(runner.position), way: wayOf(runner), good }];
    });
  },
};
