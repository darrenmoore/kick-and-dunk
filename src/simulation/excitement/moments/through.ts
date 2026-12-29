import { cfg } from '../../../content/config.ts';
import { against, byId, canStop, type Moment, onGround, share } from '../moment.ts';

/** A pass or shot that only just gets between two of them. */
export const through: Moment = {
  id: 'through',
  find({ before, now }) {
    const { near, high, fast } = cfg('excitement.moments.through');
    return now.balls.flatMap((ball) => {
      const was = before.balls.find(({ id }) => id === ball.id);
      const kicker = byId(now, ball.lastTouch);
      const speed = Math.hypot(ball.velocity.x, ball.velocity.z);
      if (!was || !kicker || ball.held !== 'free' || was.held !== 'free' || !ball.live || speed < fast || ball.position.y > high) return [];
      const [from, to] = [was.position, ball.position];
      const others = against(now, kicker).filter(canStop);
      return others.flatMap((one, i) => others.slice(i + 1).flatMap((two) => {
        const [a, b] = [one.position, two.position];
        const side = ({ x, z }: typeof from) => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
        const [sideFrom, sideTo] = [side(from), side(to)];
        if (sideFrom * sideTo >= 0) return [];
        const along = sideFrom / (sideFrom - sideTo);
        const at = { x: from.x + (to.x - from.x) * along, z: from.z + (to.z - from.z) * along };
        const [near1, near2] = [a, b].map((each) => Math.hypot(each.x - at.x, each.z - at.z)) as [number, number];
        const gap = Math.hypot(a.x - b.x, a.z - b.z);
        // Between them, and not past both on one side.
        if (near1 > near || near2 > near || Math.max(near1, near2) > gap) return [];
        const good = 0.4 + 0.4 * share(gap, near * 2, near * 0.8) + 0.2 * share(speed, fast, cfg('game.ball.shotSpeedMax'));
        return [{ of: 'ball', player: kicker.id, past: [one.id, two.id], at: onGround(at), way: { x: ball.velocity.x / speed, z: ball.velocity.z / speed }, good }];
      }));
    });
  },
};
