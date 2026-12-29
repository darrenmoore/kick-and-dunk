import { cfg } from '../../content/config.ts';
import type { End } from '../arena_shape.ts';
import type { BallState, MatchState, PlayerState, Vec3 } from '../types.ts';

export type SeenPlayer = Pick<PlayerState, 'id' | 'team' | 'role' | 'position' | 'velocity' | 'facing' | 'charge' | 'move'>;
export type SeenBall = Pick<BallState, 'position' | 'velocity' | 'held' | 'holder' | 'live'>;

/** What a bot has to go on: itself as it is now, and everybody else as they were a moment ago. */
export interface Sight {
  me: PlayerState;
  mates: SeenPlayer[];
  foes: SeenPlayer[];
  ball: SeenBall;
  /** Seconds since the match began. */
  now: number;
  /** Seconds since play last began. Without a clock it never did. */
  sinceWhistle: number;
  /** The end to guard and the end to score in. */
  own: End;
  theirs: End;
}

export const apart = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

const later = ({ x, y, z }: Vec3, velocity: Vec3, seconds: number): Vec3 =>
  ({ x: x + velocity.x * seconds, y, z: z + velocity.z * seconds });

/** Where a loose ball will have flown to, not counting anything it may hit on the way. */
function fly(ball: SeenBall, seconds: number): SeenBall {
  const { gravity, radius } = cfg('game.ball');
  const { position, velocity } = ball;
  const y = position.y + velocity.y * seconds - (gravity * seconds * seconds) / 2;
  return y < radius
    ? { ...ball, position: { ...later(position, velocity, seconds), y: radius }, velocity: { ...velocity, y: 0 } }
    : { ...ball, position: { ...later(position, velocity, seconds), y }, velocity: { ...velocity, y: velocity.y - gravity * seconds } };
}

/**
 * Remembers the last moments and shows them late, which is what makes a bot slow to notice. Like a person it guesses that
 * whoever was running still is, so it does not trail behind them.
 */
export function createEyes(id: string, { own, theirs }: { own: End; theirs: End }) {
  const past: { players: SeenPlayer[]; balls: SeenBall[] }[] = [];

  return (state: MatchState, reactionSeconds: number): Sight | undefined => {
    const perSecond = cfg('game.simulation.stepsPerSecond');
    past.push({
      players: state.players.map(({ id: who, team, role, facing, charge, move, position, velocity }) =>
        ({ id: who, team, role, facing, charge, move, position: { ...position }, velocity: { ...velocity } })),
      balls: state.balls.map(({ position, velocity, held, holder, live }) => ({ position: { ...position }, velocity: { ...velocity }, held, holder, live })),
    });
    while (past.length > Math.round(reactionSeconds * perSecond) + 1) past.shift();
    const seen = past[0];
    const me = state.players.find((player) => player.id === id);
    if (!seen || !me) return undefined;
    const late = (past.length - 1) / perSecond;
    const players = seen.players.map((player) => ({ ...player, position: later(player.position, player.velocity, late) }));
    const balls = seen.balls.map((ball) => (ball.held === 'free' ? fly(ball, late) : { ...ball, position: later(ball.position, ball.velocity, late) }));
    const mine = state.balls.find((ball) => ball.id === me.ball);
    const [ball] = mine ? [mine] : balls.sort((one, two) => Number(two.live) - Number(one.live) || apart(one.position, me.position) - apart(two.position, me.position));
    if (!ball) return undefined;
    return {
      me,
      ball,
      mates: players.filter((player) => player.team === me.team && player.id !== id),
      foes: players.filter((player) => player.team !== me.team),
      now: state.tick / perSecond,
      sinceWhistle: state.clock?.phaseTime ?? Infinity,
      own,
      theirs,
    };
  };
}
