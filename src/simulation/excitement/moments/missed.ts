import { cfg } from '../../../content/config.ts';
import { byId, far, type Moment, onGround, share, wayOf } from '../moment.ts';

/** An opponent's tackle just misses her. */
export const missed: Moment = {
  id: 'missed',
  find({ now, events, since }) {
    const { near, overSeconds } = cfg('excitement.moments.missed');
    return events.flatMap((event) => {
      if (event.type !== 'tackle' || event.from !== null) return [];
      const tackler = byId(now, event.player);
      if (!tackler) return [];
      return now.players.flatMap((runner) => {
        // A keeper with the ball stands still, so it is nothing clever.
        if (runner.ball === null || runner.team === tackler.team || runner.role === 'keeper') return [];
        const nearest = Math.min(...since(overSeconds).map((state) => {
          const [one, two] = [byId(state, runner.id), byId(state, tackler.id)];
          return one && two ? far(one.position, two.position) : Infinity;
        }));
        if (nearest > near) return [];
        const speed = Math.hypot(runner.velocity.x, runner.velocity.z);
        const good = 0.35 + 0.35 * share(nearest, near, cfg('game.tackle.reach')) + 0.3 * share(speed, 1, cfg('game.player.sprintSpeed'));
        return [{ of: 'runner', player: runner.id, past: [tackler.id], at: onGround(runner.position), way: wayOf(runner), good }];
      });
    });
  },
};
