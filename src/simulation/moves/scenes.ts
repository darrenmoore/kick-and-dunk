import { cfg } from '../../content/config.ts';
import { headed, headingTo } from '../aim.ts';
import { arenaShape, type Point } from '../arena_shape.ts';
import type { AnyButton, Command, Match, MatchSetup, PlayerState } from '../types.ts';
import { momentCalled } from './moments.ts';

/** How to do a move in a scene: play `first`, one for each step, and then press `button` with the stick held `move`. */
export interface Scene { first: readonly Command[]; button: AnyButton; move: Point }

export interface Arranged {
  her: string;
  /** Somebody of the other team, for a move that needs one. */
  them?: string;
  /** Somebody of her own team, for a moment that has `friend`. */
  friend?: string;
  /** Where she stands: metres from the line she scores behind, and towards the camera. Each scene has a place of its own. */
  at?: { out: number; z: number };
}

const STILL: Command = { move: { x: 0, z: 0 }, pass: false, shoot: false, special: false, run: false };
const times = (seconds: number, command: Command): Command[] => Array.from({ length: Math.round(seconds * cfg('game.simulation.stepsPerSecond')) }, () => command);

/**
 * Puts her, the ball and somebody in her way where a moment fits: for tests, the page of the moves tool, and learning a move. Only for a
 * match that has just been made and has not taken a step, because a match remembers more than its state.
 */
export function arrange({ state }: Match, { arena, attacks }: MatchSetup, moment: string, { her, them, friend, at }: Arranged): Scene {
  const me = state.players.find(({ id }) => id === her);
  const [ball] = state.balls;
  const found = momentCalled(moment);
  if (!me || !ball || !found) throw new Error(`No scene for ${moment}`);
  const foe = state.players.find(({ id, team }) => (them === undefined ? team !== me.team : id === them));
  const mate = state.players.find(({ id, team, role }) => (friend === undefined ? team === me.team && id !== her && role === 'player' : id === friend));
  if (found.friend && !mate) throw new Error(`${moment} needs a friend`);
  const end = arenaShape(arena).ends.find(({ side }) => attacks[me.team]?.includes(side));
  if (!end) throw new Error(`${me.team} scores nowhere`);
  const { goal, hoop, direction } = end;
  const { radius } = cfg('game.ball');
  const wall = -arena.pitch.width / 2;

  function stand(player: PlayerState, x: number, z: number, to: Point): void {
    Object.assign(player, { position: { x, y: 0, z }, velocity: { x: 0, y: 0, z: 0 }, facing: headingTo({ x, z }, to), action: 'run', actionTime: 0, ball: null });
  }
  function give(player: PlayerState, held: 'feet' | 'hands'): void {
    if (!ball) return;
    const { x, z } = headed(player.facing);
    const { ahead } = cfg('game.ball.dribble');
    const { handHeight, handsAhead } = cfg('game.player');
    const out = held === 'hands' ? handsAhead : ahead;
    ball.position = { x: player.position.x + x * out, y: held === 'hands' ? handHeight : radius, z: player.position.z + z * out };
    Object.assign(ball, { velocity: { x: 0, y: 0, z: 0 }, held, holder: player.id, lastTouch: player.id });
    player.ball = ball.id;
  }
  /** She stands there and looks at the goal or the hoop. */
  const place = (out: number, z: number, to: Point = { x: goal.x, z: 0 }) => stand(me, goal.x - direction * (at?.out ?? out), at?.z ?? z, to);
  const ahead = (metres: number, from = me.position): Point => {
    const { x, z } = headed(me.facing);
    return { x: from.x + x * metres, z: from.z + z * metres };
  };
  const scene = (first: Command[] = [], move: Point = headed(me.facing)): Scene => ({ first, button: found.button, move });
  /** Nobody in the way of a scene that needs nobody. */
  const sendAway = () => { if (foe) stand(foe, -goal.x * 0.6, -wall - 1, me.position); };
  if (found.super && state.hype[me.team]) Object.assign(state.hype[me.team] ?? {}, { full: 1 });

  switch (moment) {
    case 'super-kick':
      sendAway();
      place(8, 1);
      give(me, 'feet');
      return scene();
    case 'super-dunk':
      sendAway();
      place(5, 1.5, hoop);
      give(me, 'hands');
      return scene();
    case 'near-hoop':
      sendAway();
      place(3, 1.2, hoop);
      give(me, 'hands');
      return scene();
    case 'in-hands':
      sendAway();
      place(5.5, 1.5, hoop);
      give(me, 'hands');
      return scene();
    case 'over-them':
    case 'round-them': {
      place(8, 1);
      give(me, moment === 'over-them' ? 'feet' : 'hands');
      const { x, z } = ahead(1.7);
      if (foe) stand(foe, x, z, me.position);
      return scene();
    }
    case 'just-passed': {
      sendAway();
      // Running at the wall half-way, as with the arrow keys, and then on beside it.
      const way = { x: direction * Math.SQRT1_2, z: -Math.SQRT1_2 };
      stand(me, goal.x - direction * (at?.out ?? 12), at?.z ?? wall + 3.6, { x: me.position.x, z: wall });
      me.facing = headingTo({ x: 0, z: 0 }, way);
      give(me, 'feet');
      const going: Command = { ...STILL, move: way };
      const on: Command = { ...STILL, move: { x: direction, z: 0 } };
      return scene([...times(0.15, going), ...times(0.05, { ...going, pass: true }), ...times(0.1, on)], on.move);
    }
    case 'running-after': {
      place(8, 1);
      const { x, z } = ahead(4.2);
      if (foe) {
        stand(foe, x, z, ahead(9));
        give(foe, 'feet');
      }
      const way = headed(me.facing);
      return scene(times(0.25, { ...STILL, move: way }), way);
    }
    case 'high-ball':
    case 'low-ball': {
      sendAway();
      place(moment === 'high-ball' ? 4.5 : 5, 1.2);
      const { x, z } = ahead(moment === 'high-ball' ? 1.1 : 0.9);
      Object.assign(ball, { position: { x, y: moment === 'high-ball' ? 3 : 1.1, z }, velocity: { x: 0, y: moment === 'high-ball' ? 0 : 1, z: 0 }, held: 'free', holder: null, lastTouch: null });
      return scene();
    }
    case 'winding-up': {
      place(8, 1);
      give(me, 'feet');
      const { x, z } = ahead(3);
      if (foe) stand(foe, x, z, me.position);
      const way = headed(me.facing);
      // Hardly pushed, so that she aims and stays about where she is.
      return scene(times(0.3, { ...STILL, move: { x: way.x * 0.05, z: way.z * 0.05 }, shoot: true }), way);
    }
    case 'own-throw': {
      sendAway();
      place(3, 1, hoop);
      // It is going to come down on the outside of the ring.
      Object.assign(ball, { position: { x: hoop.x - direction * (hoop.radius + 0.12), y: hoop.y + 0.9, z: 0.1 }, velocity: { x: 0, y: 2.5, z: 0 }, held: 'free', holder: null, lastTouch: me.id });
      return scene();
    }
    case 'just-gave': {
      sendAway();
      place(10, 2);
      if (mate) stand(mate, me.position.x + direction * 3, me.position.z - 3, me.position);
      if (mate) me.facing = headingTo(me.position, mate.position);
      give(me, 'hands');
      const way = headed(me.facing);
      return scene([...times(0.05, { ...STILL, move: way, pass: true }), ...times(0.1, { ...STILL, move: { x: direction, z: 0 } })], { x: direction, z: 0 });
    }
    case 'friend-at-hoop':
      sendAway();
      if (mate) stand(mate, hoop.x - direction * 1.6, 0.4, hoop);
      place(7, 1.5, mate?.position);
      give(me, 'hands');
      return scene();
    default:
      throw new Error(`No scene for ${moment}`);
  }
}
