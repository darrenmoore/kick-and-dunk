import { cfg } from '../../content/config.ts';
import { headingTo, turnBetween } from '../aim.ts';
import { insideWalls, type Point } from '../arena_shape.ts';
import { heading } from '../player.ts';
import { inTheWay, wayTo } from './places.ts';
import type { Rule } from './rule.ts';

/** Metres that are looked at beside somebody, and how closely. */
const LOOKS = 4;
const EVERY = 0.4;
/** Radians. Less than this is straight at them, and to neither side. */
const STRAIGHT = 0.05;

/** Dodge: past whoever is in the way, with the ball, on the side she steers to. They can neither stop her nor tackle her. */
export const round: Rule = (stage) => {
  const { me, command, world, numbers: { reach, speed, recovery }, worked } = stage;
  const them = inTheWay(stage, reach);
  if (!them) return { isOver: () => true };
  const { beside, past, doneAt, safeAfter, roomier } = cfg('tricks.dodge');
  const from = { ...me.state.position };
  const way = wayTo(from, them.state.position);
  const across = { x: way.z, z: -way.x };
  const place = (side: number, out: number, ahead: number): Point => {
    const { x, z } = them.state.position;
    return { x: x + across.x * side * out + way.x * ahead, z: z + across.z * side * out + way.z * ahead };
  };
  function roomOn(side: number): number {
    let room = 0;
    while (room < LOOKS && insideWalls(world.shape.walls, place(side, room + EVERY, 0))) room += EVERY;
    return room;
  }
  const off = turnBetween(headingTo(from, them.state.position), heading(me, command));
  let side = Math.abs(off) > STRAIGHT ? Math.sign(off) : roomOn(1) >= roomOn(-1) ? 1 : -1;
  if (roomOn(-side) > roomOn(side) + roomier) side = -side;
  /** Metres past them. */
  const ahead = () => (me.state.position.x - them.state.position.x) * way.x + (me.state.position.z - them.state.position.z) * way.z;
  const to = () => (ahead() < -0.2 ? place(side, beside, 0) : place(side, beside / 2, past));
  me.safe = Math.max(me.safe, recovery + safeAfter);
  return {
    steer: () => ({ to: to(), speed }),
    isOver() {
      if (me.state.ball === null) return true;
      if (ahead() < doneAt) return false;
      worked();
      return true;
    },
    to,
    through: true,
  };
};
