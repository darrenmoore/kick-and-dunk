import { cfg } from '../../content/config.ts';
import type { End, Point } from '../arena_shape.ts';
import { apart, type Sight } from './sight.ts';

/** A goal that went past this keeper: where it was shot from, where it crossed the line, and how well they still know it. */
interface Past { from: Point; z: number; weight: number }

const past = (from: Point, z: number): Past => ({ from, z, weight: 1 });

/**
 * What a keeper has learnt in this match. Each goal from about the same place to about the same side is expected a little more, so
 * a trick that always worked stops working, and another one is worth a try.
 */
export function createMemory(own: End) {
  let goals: Past[] = [];
  let hoops: Past[] = [];
  let from: Point | undefined;
  let wasLive = true;

  return {
    /** Once for each step, also when play has stopped. */
    watch({ ball, foes }: Pick<Sight, 'ball' | 'foes'>): void {
      const { fade, forgetsSeconds } = cfg('ai.play.memory');
      const forgets = 1 - 1 / (forgetsSeconds * cfg('game.simulation.stepsPerSecond'));
      for (const each of [...goals, ...hoops]) each.weight *= forgets;
      if (foes.some(({ id }) => id === ball.holder)) from = { x: ball.position.x, z: ball.position.z };
      // They see it late, and so further on than where it went in.
      const beyond = (ball.position.x - own.goal.x) * own.direction;
      const speed = ball.velocity.x * own.direction;
      const z = ball.position.z - (beyond > 0 && speed > 1 ? (ball.velocity.z * beyond) / speed : 0);
      const isOver = wasLive && !ball.live;
      wasLive = ball.live;
      if (!isOver || !from) return;
      const faded = (list: Past[]) => list.map((each) => ({ ...each, weight: each.weight * fade }));
      // Seen late it has dropped a long way already, but still right under the hoop.
      if (apart(ball.position, own.hoop) < own.hoop.radius * 2 && beyond < 0) hoops = [...faded(hoops), past(from, 0)];
      else if (beyond >= -0.5 && ball.position.y < own.goal.height && Math.abs(z) < own.goal.halfWidth + 0.5) goals = [...faded(goals), past(from, z)];
    },
    /** How surely a throw from here is expected, from 0 to 1. Where from matters less than for a shot: it always goes to the hoop. */
    expectsHoop(at: Point): number {
      const { near, surer } = cfg('ai.play.memory');
      return Math.min(1, surer * hoops.reduce((sum, { from, weight }) => sum + weight * Math.max(0, 1 - apart(from, at) / (near * 2)), 0));
    },
    /** Where a shot from here is expected to go, and how surely, from 0 to 1. `knows`: from here they have seen some go in, to whichever side. */
    expects(at: Point): { z: number; sure: number; knows: number } {
      const { near, surer } = cfg('ai.play.memory');
      const sides = [-1, 1].map((side) => {
        let [weight, sum] = [0, 0];
        for (const goal of goals) {
          if (Math.sign(goal.z || 1) !== side) continue;
          const like = goal.weight * Math.max(0, 1 - apart(goal.from, at) / near);
          weight += like;
          sum += like * goal.z;
        }
        return { weight, z: weight > 0 ? sum / weight : 0 };
      }).sort((one, two) => two.weight - one.weight);
      const [more, less] = sides;
      if (!more || !less) return { z: 0, sure: 0, knows: 0 };
      return { z: more.z, sure: Math.min(1, (more.weight - less.weight) * surer), knows: Math.min(1, (more.weight + less.weight) * surer) };
    },
  };
}
