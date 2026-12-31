import { type Camera, Group, MathUtils, Vector3 } from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { gives, helpOf } from '../../simulation/assist.ts';
import { personOf, steeredBy } from '../../simulation/steering.ts';
import type { BallState, MatchEvent, MatchSetup, MatchState, PlayerState, Vec3 } from '../../simulation/types.ts';
import type { Quality } from '../arena/piece.ts';
import { type BallView, createBallView } from './ball.ts';
import { createCall } from './call.ts';
import { floatOf, isForTheAir, isSuper } from './move_looks.ts';
import { isCalm } from '../library/lettering.ts';
import { createNames } from './names.ts';
import { createNextMark } from './next_mark.ts';
import { createPlayerView, type PersonMarks, type PlayerView } from './player.ts';
import { createTrail } from './trail.ts';

export interface MatchView {
  object: Group;
  /**
   * Draws a moment between two steps: `share` 0 is `before` and 1 is `now`. It reads the match and never
   * changes it. `seconds` since the last picture are for things that move by themselves.
   */
  draw(before: MatchState, now: MatchState, share: number, seconds: number): void;
  /**
   * Everybody is somewhere else in the next picture, and nobody ran there. `isAgain` is for something that has been seen already: it is done the same
   * way again, and nobody's name is over them.
   */
  cut(isAgain: boolean): void;
  /** For what is said over somebody's head. */
  onEvent(event: MatchEvent): void;
  dispose(): void;
}

interface DrawnBall { view: BallView; lastHeldBy?: PlayerView }

/**
 * Everybody and every ball in a match. `people` is whom persons begin as, her first: the ones with a ring and a name. Those go along when somebody
 * changes player.
 */
export function createMatchView(characters: readonly Character[], { people, camera, home = camera, attacks = {}, names, quality }: {
  people: readonly string[];
  camera: Camera;
  /** Sees the whole pitch, wherever the other one is. Her name stays as big as it is there. */
  home?: Camera;
  /** By team, the ends they score in. */
  attacks?: MatchSetup['attacks'];
  /** Small names over everybody else, for as long as it says true. Left out, there are none, as in a lesson. */
  names?: () => boolean;
  /** For good: another one is seen from the next match on. */
  quality?: Quality;
}): MatchView {
  const object = new Group();
  const players = new Map<string, PlayerView>();
  const myTeam = characters.find(({ id }) => id === people[0])?.team;
  for (const character of characters) {
    const place = people.indexOf(character.id);
    const side = character.team === myTeam ? 'friend' : 'rival';
    const view = createPlayerView(character, place >= 0 ? 'me' : side, Math.max(0, place), side, quality);
    players.set(character.id, view);
    object.add(view.object);
  }
  const balls = new Map<number, DrawnBall>();
  /** Whom each person is drawn as playing, and how far their ring still has to fly to get there. */
  const drawnAs = people.map((person) => {
    const marks = players.get(person)?.marks();
    return { person, is: person, marks, from: new Vector3(), left: 0, trail: createTrail(), next: marks && createNextMark(marks.color) };
  });
  for (const { trail, next } of drawnAs) object.add(trail.object, ...(next ? [next.object] : []));
  const at = new Vector3();
  let isAgain = false;
  let isCut = false;
  const call = createCall({ people: () => drawnAs.map(({ is }) => is) });
  object.add(call.object);
  const others = names && createNames(characters, { friends: myTeam });
  if (others) object.add(others.object);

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
      if (!drawnAs.some(({ is }) => is === her.id) || !her.can.shoot || held !== 'free' || !live || !isForTheAir(her.can.shoot)) return false;
      const away = (at: Vec3) => Math.hypot(at.x - her.position.x, at.z - her.position.z);
      return every.every((ball) => ball.held !== 'free' || away(ball.position) >= away(position));
    });
  }

  /** Rings and names go over to whoever is played now. All come off first, because two people may change places. */
  function changeHands(now: MatchState): void {
    const changed = drawnAs.filter(({ person, is }) => steeredBy(now, person) !== is);
    const off = changed.map((each): { each: (typeof drawnAs)[number]; marks: PersonMarks | undefined } => {
      each.from.copy(players.get(each.is)?.feet() ?? each.from);
      return { each, marks: players.get(each.is)?.takeOff() };
    });
    for (const { each, marks } of off) {
      each.is = steeredBy(now, each.person);
      if (marks) players.get(each.is)?.putOn(marks);
      // For a kick-off everybody is put back in place anyway.
      each.left = isCut || isCalm() || now.clock?.phase === 'kick-off' ? 0 : 1;
    }
  }

  /** The ring flies there in a moment with a streak of light behind it, so that she never has to look for herself. */
  function flyOver(seconds: number, camera: Camera): void {
    const { seconds: lasts, trail: look } = cfg('game.cues.change');
    for (const each of drawnAs) {
      const { is, marks, from, trail } = each;
      const to = players.get(is)?.feet();
      if (!marks || !to) continue;
      each.left = Math.max(0, each.left - seconds / lasts);
      const share = MathUtils.smoothstep(each.left, 0, 1);
      marks.object.position.subVectors(from, to).multiplyScalar(share);
      at.copy(to).add(marks.object.position).setY(0.5);
      if (each.left > 0 || trail.object.visible) trail.draw(at, each.left > 0 ? 1 : 0, marks.color, camera, seconds, look);
    }
  }

  // Here already, so that the graphics card is ready for the first one.
  drawnBall(0);

  return {
    object,
    cut(again) {
      isAgain = again;
      isCut = true;
      for (const each of drawnAs) each.left = 0;
      for (const view of players.values()) view.cut(again);
    },
    draw(before, now, share, seconds) {
      changeHands(now);
      isCut = false;
      now.players.forEach((player, i) => {
        const inHands = now.balls.some(({ held, holder }) => held === 'hands' && holder === player.id);
        players.get(player.id)?.draw(before.players[i] ?? player, player, now.clock, share, seconds, {
          inHands,
          ball: player.move ? ballOf(player, before, now, share) : undefined,
          shocked: isShocked(player, now),
          meeting: now.meeting[player.id],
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
        drawn.view.draw(before.balls[i] ?? ball, ball, share, seconds, { grip: holder?.grip, up: floatOf(before, now, ball, share), press: isForHer(ball, now), met: Object.values(now.meeting).some((meeting) => meeting?.ball === ball.id) });
      });
      const seen = [...balls.values()].map(({ view }) => view.at);
      for (const player of now.players) players.get(player.id)?.drawOverhead(player.charge, gives(helpOf(now, personOf(now, player.id))).stripe, seen, { camera, home }, seconds);
      flyOver(seconds, camera);
      for (const { person, next } of drawnAs) next?.draw(players.get(now.next[person] ?? '')?.head(), { camera, home });
      call.draw(now, seconds, { camera, home, headOf: (id) => players.get(id)?.head(), towards: (team) => (attacks[team]?.includes('left') ? -1 : 1) });
      others?.draw({
        headOf: (id) => players.get(id)?.head(),
        playing: drawnAs.map(({ is }) => is),
        own: people,
        marked: [...people.map((person) => now.next[person]), call.caller],
        holder: now.players.find(({ ball }) => ball !== null)?.id,
        balls: seen,
        mayShow: !isAgain && (names?.() ?? false) && now.clock?.phase !== 'over',
      }, { camera, home }, seconds);
    },
    onEvent(event) {
      if ((event.type === 'kick' || event.type === 'throw') && event.timing) players.get(event.player)?.sayHow(event.timing);
      if ('ball' in event && event.type !== 'bounce') drawnBall(event.ball).view.wobble(event.type === 'kick' && event.timing === 'wild');
    },
    dispose() {
      for (const view of players.values()) view.dispose();
      for (const { view } of balls.values()) view.dispose();
      call.dispose();
      others?.dispose();
      for (const { trail, next } of drawnAs) {
        trail.object.geometry.dispose();
        trail.object.material.dispose();
        next?.dispose();
      }
    },
  };
}
