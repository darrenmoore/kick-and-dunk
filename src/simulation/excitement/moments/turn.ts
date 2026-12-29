import { cfg } from '../../../content/config.ts';
import { cos } from '../../../core/trig.ts';
import { against, byId, canStop, carriers, far, type Moment, onGround, share } from '../moment.ts';

/** Turning hard at full speed, away from somebody close by. Turning towards them is what comes before a dodge. */
export const turn: Moment = {
  id: 'turn',
  find({ now, ago }) {
    const { overSeconds, degrees, near, fast, behind } = cfg('excitement.moments.turn');
    const then = ago(overSeconds);
    const enough = fast * cfg('game.player.runSpeed');
    return carriers(now).flatMap((runner) => {
      const was = byId(then, runner.id);
      if (!was || was.ball === null) return [];
      const [from, to] = [was.velocity, runner.velocity];
      const [fromSpeed, toSpeed] = [Math.hypot(from.x, from.z), Math.hypot(to.x, to.z)];
      if (fromSpeed < enough || toSpeed < enough) return [];
      // -1 for straight back.
      const same = (from.x * to.x + from.z * to.z) / (fromSpeed * toSpeed);
      const limit = cos((degrees * Math.PI) / 180);
      if (same > limit) return [];
      const way = { x: to.x / toSpeed, z: to.z / toSpeed };
      const ahead = ({ position: { x, z } }: typeof runner) => (x - runner.position.x) * way.x + (z - runner.position.z) * way.z;
      const [close] = against(now, runner).filter((other) => canStop(other) && ahead(other) < -behind)
        .map((other) => ({ other, away: far(other.position, runner.position) }))
        .filter(({ away }) => away < near).sort((one, two) => one.away - two.away);
      if (!close) return [];
      const good = 0.45 * share(same, limit, -1) + 0.35 * share(close.away, near, 0.8) + 0.2 * share(toSpeed, enough, cfg('game.player.sprintSpeed'));
      return [{ of: 'runner', player: runner.id, past: [close.other.id], at: onGround(runner.position), way, good }];
    });
  },
};
