import { cfg } from '../../../content/config.ts';
import { against, byId, canStop, carriers, far, type Moment, onGround, share } from '../moment.ts';

/** With the ball, close by an opponent who was in front of her and is now behind. */
export const past: Moment = {
  id: 'past',
  find({ now, ago, since }) {
    const { overSeconds, atLeast, near, front, behind } = cfg('excitement.moments.past');
    const then = ago(overSeconds);
    return carriers(now).flatMap((runner) => {
      const was = byId(then, runner.id);
      if (!was || was.ball === null) return [];
      const run = far(runner.position, was.position);
      // Against the way she ran, and not the way she looks, or turning round would put somebody behind her.
      if (run < atLeast) return [];
      const way = { x: (runner.position.x - was.position.x) / run, z: (runner.position.z - was.position.z) / run };
      return against(now, runner).flatMap((other) => {
        const they = byId(then, other.id);
        if (!they || !canStop(other) || !canStop(they)) return [];
        const ahead = (one: typeof other, me: typeof runner) => (one.position.x - me.position.x) * way.x + (one.position.z - me.position.z) * way.z;
        const left = ahead(other, runner);
        if (ahead(they, was) < front || left > -behind || left < -behind * 4) return [];
        const nearest = Math.min(...since(overSeconds).map((state) => {
          const [one, two] = [byId(state, runner.id), byId(state, other.id)];
          return one && two ? far(one.position, two.position) : Infinity;
        }));
        if (nearest > near) return [];
        const { x, z } = was.velocity;
        const speed = Math.hypot(runner.velocity.x, runner.velocity.z);
        const before = Math.hypot(x, z);
        const same = speed && before ? (x * runner.velocity.x + z * runner.velocity.z) / (speed * before) : 1;
        const good = 0.4 * share(nearest, near, cfg('game.player.radius') * 2)
          + 0.35 * share(speed, cfg('game.player.runSpeed') * 0.5, cfg('game.player.sprintSpeed'))
          + 0.25 * share(same, 1, 0);
        return [{ of: 'runner', player: runner.id, past: [other.id], at: onGround(runner.position), way, good }];
      });
    });
  },
};
