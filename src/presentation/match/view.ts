import { type Camera, Group } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { gives, helpOf } from '../../simulation/assist.ts';
import type { BallState, MatchEvent, MatchState, PlayerState, Vec3 } from '../../simulation/types.ts';
import { type BallView, createBallView } from './ball.ts';
import { floatOf, isForTheAir, isSuper } from './move_looks.ts';
import { createPlayerView, type PlayerView } from './player.ts';

export interface MatchView {
  object: Group;
  /**
   * Draws a moment between two steps: `share` 0 is `before` and 1 is `now`. It reads the match and never
   * changes it. `seconds` since the last picture are for things that move by themselves.
   */
  draw(before: MatchState, now: MatchState, share: number, seconds: number): void;
  /** For what is said over somebody's head. */
  onEvent(event: MatchEvent): void;
  dispose(): void;
}

interface DrawnBall { view: BallView; lastHeldBy?: PlayerView }

/** Everybody and every ball in a match. `people` is whom persons play, her first: the ones with a ring and a name. */
export function createMatchView(characters: readonly Character[], { people, camera, home = camera }: {
  people: readonly string[];
  camera: Camera;
  /** Sees the whole pitch, wherever the other one is. Her name stays as big as it is there. */
  home?: Camera;
}): MatchView {
  const object = new Group();
  const players = new Map<string, PlayerView>();
  const myTeam = characters.find(({ id }) => id === people[0])?.team;
  for (const character of characters) {
    const place = people.indexOf(character.id);
    const view = createPlayerView(character, place >= 0 ? 'me' : character.team === myTeam ? 'friend' : 'rival', Math.max(0, place));
    players.set(character.id, view);
    object.add(view.object);
  }
  const balls = new Map<number, DrawnBall>();

  function drawnBall(id: number): DrawnBall {
    const known = balls.get(id);
    if (known) return known;
    const made: DrawnBall = { view: createBallView() };
    balls.set(id, made);
    object.add(made.view.object);
    return made;
  }
  /** The ball somebody has, or else the nearest one to them, and where it is just now. */
  function ballOf({ ball: id, position }: PlayerState, before: MatchState, now: MatchState, share: number): Vec3 | undefined {
    let [found, nearest]: [number, number] = [-1, Infinity];
    now.balls.forEach((ball, i) => {
      const away = ball.id === id ? -1 : Math.hypot(ball.position.x - position.x, ball.position.y - position.y, ball.position.z - position.z);
      if (away < nearest) [found, nearest] = [i, away];
    });
    const ball = now.balls[found];
    const { position: to } = ball ?? {};
    const from = before.balls[found]?.position ?? to;
    if (!ball || !to || !from) return undefined;
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share + floatOf(before, now, ball, share), z: from.z + (to.z - from.z) * share };
  }

  /** Somebody of the other team winds up a super so near that they can only stare. */
  function isShocked({ team, position }: PlayerState, { players: all }: MatchState): boolean {
    return all.some((other) => other.team !== team && other.move && isSuper(other.move.id)
      && Math.hypot(other.position.x - position.x, other.position.z - position.z) < cfg('effects.exclaim.shocked'));
  }

  /** The one that a person can do something with in the air right now. */
  function isForHer({ held, live, position }: BallState, { players: all, balls: every }: MatchState): boolean {
    return all.some((her) => {
      if (!people.includes(her.id) || !her.can.shoot || held !== 'free' || !live || !isForTheAir(her.can.shoot)) return false;
      const away = (at: Vec3) => Math.hypot(at.x - her.position.x, at.z - her.position.z);
      return every.every((ball) => ball.held !== 'free' || away(ball.position) >= away(position));
    });
  }

  // Here already, so that the graphics card is ready for the first one.
  drawnBall(0);

  return {
    object,
    draw(before, now, share, seconds) {
      now.players.forEach((player, i) => {
        const inHands = now.balls.some(({ held, holder }) => held === 'hands' && holder === player.id);
        players.get(player.id)?.draw(before.players[i] ?? player, player, now.clock, share, seconds, {
          inHands,
          ball: player.move ? ballOf(player, before, now, share) : undefined,
          shocked: isShocked(player, now),
          superReady: (now.hype[player.team]?.full ?? 0) >= 1,
        });
      });
      // After the players, because a held ball goes where the hands have got to.
      now.balls.forEach((ball, i) => {
        const drawn = drawnBall(ball.id);
        if (ball.held === 'hands' && ball.holder) drawn.lastHeldBy = players.get(ball.holder);
        // Or it would go back to those hands when they pick up another ball.
        else if (!drawn.lastHeldBy?.grip.amount) drawn.lastHeldBy = undefined;
        const holder = drawn.lastHeldBy;
        if (holder) holder.grip.covered = [...players.values()].some((other) => other !== holder && other.isInFrontOf(holder.grip.at, camera));
        drawn.view.draw(before.balls[i] ?? ball, ball, share, seconds, { grip: holder?.grip, up: floatOf(before, now, ball, share), press: isForHer(ball, now) });
      });
      const seen = [...balls.values()].map(({ view }) => view.at);
      for (const player of now.players) players.get(player.id)?.drawOverhead(player.charge, gives(helpOf(now, player.id)).stripe, seen, { camera, home }, seconds);
    },
    onEvent(event) {
      if (event.type === 'kick' && event.timing) players.get(event.player)?.sayHow(event.timing);
      if ('ball' in event && event.type !== 'bounce') drawnBall(event.ball).view.wobble(event.type === 'kick' && event.timing === 'wild');
    },
    dispose() {
      for (const view of players.values()) view.dispose();
      for (const { view } of balls.values()) view.dispose();
    },
  };
}
