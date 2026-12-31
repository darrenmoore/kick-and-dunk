import {
  type Camera, CustomBlending, GreaterDepth, Group, MathUtils, Mesh, MeshBasicMaterial, type Object3D, Vector3,
} from 'three';
import type { Character } from '../../content/character.ts';
import { cfg } from '../../content/config.ts';
import { team } from '../../content/lookup.ts';
import type { Timing } from '../../simulation/shot.ts';
import type { Clock, Meeting, PlayerState, Vec3 } from '../../simulation/types.ts';
import { createAnimator } from '../animation/animator.ts';
import { type Clip, type ClipId, clips, HOLDING, JUMP } from '../animation/clips.ts';
import { createGoalDance } from '../animation/goal_dance.ts';
import { mirrored } from '../animation/keyframes.ts';
import { disposeAll } from '../arena/dispose.ts';
import type { Quality } from '../arena/piece.ts';
import { type FaceId, USUAL_FACE } from '../characters/faces.ts';
import { type CharacterModel, createCharacterModel } from '../characters/model.ts';
import { vivid } from '../effects/shared/sparks.ts';
import { isCalm } from '../library/lettering.ts';
import type { Grip } from './ball.ts';
import { createCrescent } from './crescent.ts';
import { createGlide } from './glide.ts';
import { createGhosts } from './ghosts.ts';
import { brokenRing, energyRing, glowingRing, groundMark, OVER_OTHERS, roundedSquare, superRing } from './marks.ts';
import { clipsOf, isSuper, lookOf, moveOf, sinceAct, throughOf } from './move_looks.ts';
import { createOverhead, type Watching } from './overhead.ts';

/** Slower than this is standing still. */
const STANDING = 0.4;
/** Seconds for the ball to go from the simulation's place to the drawn hands, or back. */
const GRIP_SECONDS = 0.1;
/** Share of a hand that sinks into the ball, so that it looks held and not balanced. */
const SINK = 0.6;
const HAND = 0.04;
/** Half as wide as somebody looks, for each metre of their height. */
const WIDE = 0.3;
/** The simulation throws a keeper sideways at once, so the dive's wind-up is left out. */
const DIVE_FROM = 0.2;
/** Seconds to turn round to us and celebrate. */
const TURN_SECONDS = 0.3;

/** The same for a ball that has just been smashed out of them. */
const SMASH_SECONDS = 0.05;
/** She is drawn at most this many metres from where she is, so that her foot, head or hand meets the ball. */
const MOST_REACH = 0.9;
/** Seconds to get back to where she is, after that. */
const REACH_BACK = 0.18;
/** From here on, a clip that has done its work gives way to running. */
const RUNS_FROM = 0.86;
/** Whose turn it is among the clips of a move. It goes on from match to match, and is shared by everybody. */
const turns = new Map<string, number>();

/** What else there is to know about somebody for one picture. */
export interface Around {
  inHands: boolean;
  /** Where the ball is that their move is about. */
  ball?: Vec3 | undefined;
  /** Where they are being helped to meet a pass. */
  meeting?: Meeting | undefined;
  /** One of the others is doing a super close by. */
  shocked: boolean;
  /** Their team has a full bar. */
  superReady: boolean;
}

/** Everybody goes on through the dances from match to match, or the first goal would always have the same one. */
const dances = new Map<string, ReturnType<typeof createGoalDance>>();
function danceOf(id: string) {
  const dance = dances.get(id) ?? createGoalDance(dances.size);
  dances.set(id, dance);
  return dance;
}

/** Whose side somebody is on, seen from the person playing. */
export type Side = 'me' | 'friend' | 'rival';

const FACES: Partial<Record<PlayerState['action'], FaceId>> = {
  tackle: 'determined', dive: 'determined', spread: 'determined', stumble: 'shocked', fooled: 'shocked', celebrate: 'laughing', move: 'determined',
};

/**
 * Her shape in one colour where something is in front of her, such as the post when she runs into a goal. A faint copy of her
 * own colours got mixed up with whoever stood there. It is drawn before the body, or her own arm would count as something in
 * front, and so not with the see-through things, which come last.
 */
function showThroughOthers({ root, cover }: CharacterModel, color: string): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color, opacity: cfg('game.cues.playerThroughOthers'), blending: CustomBlending, depthFunc: GreaterDepth, depthWrite: false,
  });
  // Not the shape of whoever else has played this one: after the body it would show through her own arm.
  root.traverse((part) => void (part instanceof Mesh && part.renderOrder !== OVER_OTHERS && (part.renderOrder = OVER_OTHERS + 1)));
  for (const copy of cover(material)) copy.renderOrder = OVER_OTHERS;
  return material;
}

/** The colour of a person's ring, name and way to the goal. `place` is 0 for her and 1 for whoever plays with or against her. */
export const colorOfPerson = (place: number): string => cfg(place ? 'game.cues.secondRing.color' : 'game.cues.ring.color');

/** On the ground under somebody whom the computer plays: a square for her friends, and one on its corner for the others. A person has a ring. */
function footMark(side: Exclude<Side, 'me'>, teamId: string) {
  const mark = groundMark(roundedSquare(), vivid(team(teamId).player.shirt));
  if (side === 'rival') mark.rotation.y = Math.PI / 4;
  return mark;
}

/** All that shows which player a person plays: ring, name, energy, and where something will come down for her. It goes along when she changes player. */
export function createPersonMarks(name: string, place = 0) {
  const color = colorOfPerson(place);
  const mark = groundMark(place ? brokenRing() : glowingRing(), color);
  const overhead = createOverhead(name, color, place > 0);
  const energy = energyRing();
  /** Where a move takes her or a pass will come down for her. */
  const target = groundMark(glowingRing(), color);
  /** Her super is ready. */
  const ready = groundMark(superRing(), cfg('effects.superGold'));
  target.visible = ready.visible = false;
  return { color, mark, overhead, energy, target, ready, readyShare: 0, targetShare: 0, object: new Group().add(mark, target, ready, energy.object, overhead.object) };
}
export type PersonMarks = ReturnType<typeof createPersonMarks>;

/**
 * One player: the body, how it moves, and what marks it out. `place` is which of the people, if one of them plays it. `without` is whose side it is
 * on once that person plays somebody else.
 */
export function createPlayerView(character: Character, side: Side, place = 0, without: Exclude<Side, 'me'> = 'friend', quality: Quality = 'high') {
  const { height } = character.body;
  const model = createCharacterModel(character, quality);
  /** For each colour of a person who has played this one: only one of them shows. */
  const throughOthers = new Map<string, MeshBasicMaterial>();
  // The dive goes to the left, so to the right it is played in a mirror.
  let mirror = false;
  /** The move that is seen, which may go on a little after it is over in the match. */
  let doing: { id: string; clip: ClipId; through: number; meets?: Vector3 } | undefined;
  /** Both arms are round a ball that the clip knows nothing about. */
  let hadInHands = false;
  let hugs = false;
  /** How each move was last done, for when it is shown again: a slam dunk may not turn into another one. */
  const done = new Map<string, { clip: ClipId; mirror: boolean }>();
  let isAgain = false;
  const animator = createAnimator((pose) => {
    const held = hugs ? { ...pose, joints: { ...pose.joints, ...HOLDING } } : pose;
    model.setPose(mirror ? mirrored(held) : held);
  }, true);
  const object = new Group().add(model.root);
  const glide = createGlide();
  const dance = danceOf(character.id);
  /** From 0 to 1: how far round to us, for a celebration. */
  let toUs = 0;
  /** Dancing for a score, until the kick-off or until they run. */
  let dancing = false;

  const square = footMark(side === 'me' ? without : side, character.team);
  object.add(square);
  let person: PersonMarks | undefined;
  const color = team(character.team).player.shirt;
  const ghosts = createGhosts(model);
  const limb = createCrescent();
  object.add(ghosts.object, limb.object);

  function putOn(marks: PersonMarks): void {
    person = marks;
    object.add(marks.object);
    if (!throughOthers.has(marks.color)) throughOthers.set(marks.color, showThroughOthers(model, marks.color));
  }
  function takeOff(): PersonMarks | undefined {
    const marks = person;
    person = undefined;
    marks?.object.removeFromParent();
    return marks;
  }
  if (side === 'me') putOn(createPersonMarks(character.name, place));

  let last: Pick<PlayerState, 'action' | 'actionTime'> = { action: 'run', actionTime: 0 };
  let face: FaceId = USUAL_FACE;
  const grip: Grip = { at: new Vector3(), amount: 0, turnedAway: 0, covered: false };
  const left = new Vector3();
  const right = new Vector3();
  const head = new Vector3();
  const spot = new Vector3();
  const shift = new Vector3();

  function setFace(next: FaceId) {
    if (next !== face) model.setFace(next);
    face = next;
  }

  /** Tied to how fast she is going up or down, so it fits however high the jump is set. */
  function jump(clip: 'jump' | 'catch', { velocity }: PlayerState, started: boolean, seconds: number) {
    if (started || animator.current !== clip) animator.play(clip);
    const { gravity, jumpHeight } = cfg('game.player');
    const rising = MathUtils.clamp(velocity.y / Math.sqrt(2 * gravity * jumpHeight), -1, 1);
    animator.seek(JUMP.top - rising * (rising > 0 ? JUMP.top - JUMP.up : JUMP.down - JUMP.top));
    animator.update(seconds, 0);
  }

  /** Left and right change places without a jump in what is showing. */
  function setMirror(next: boolean) {
    if (next !== mirror) animator.flip();
    mirror = next;
  }

  function run(clip: 'run' | 'carry' | 'dash', speed: number, seconds: number) {
    const { current, share } = animator;
    animator.play(clip);
    // Keeps in step, so that taking the ball in her hands does not change which foot is down.
    if (current !== clip && (current === 'run' || current === 'carry' || current === 'dash')) animator.seek(share);
    animator.update(seconds, (speed * cfg(`animation.seconds.${clip}`)) / (cfg('animation.stride') * height));
  }

  /** What somebody does who has nothing to do. */
  function restingClip({ role, team: mine }: PlayerState, inHands: boolean, clock: Clock | null): ClipId {
    if (inHands) return 'hold';
    if (clock?.phase === 'over' && clock.winner) return clock.winner === mine ? 'cheer' : 'sulk';
    return role === 'keeper' ? 'ready' : 'idle';
  }

  /** A move goes by how far it has got in the match and never by a clock of its own, so it fits slow motion and a page that goes step by step. */
  function goOnWithMove(now: PlayerState, id: string, through: number, inHands: boolean, seconds: number) {
    const speed = Math.hypot(now.velocity.x, now.velocity.z);
    if (!doing || doing.id !== id || through < doing.through - 0.01) {
      const same = isAgain ? done.get(id) : undefined;
      const list = clipsOf(id);
      const turn = turns.get(id) ?? 0;
      if (!same) turns.set(id, turn + 1);
      const clip = same?.clip ?? list[turn % list.length] ?? 'kick';
      doing = { id, clip, through };
      const { x, z } = now.move?.to ?? now.position;
      const toLeft = (x - now.position.x) * Math.cos(now.facing) - (z - now.position.z) * Math.sin(now.facing);
      // The arm or leg that does it is the one we see best. Going round somebody has a side of its own.
      setMirror(same?.mirror ?? ((clips[clip] as Clip).touches ? Math.sin(now.facing) < 0 : toLeft < 0));
      done.set(id, { clip, mirror });
      if (!clips[clip].loop) animator.play(clip);
    }
    doing.through = through;
    const { clip } = doing;
    if (clip === 'dash') return run(clip, speed, seconds);
    const contact = moveOf(id)?.contact ?? 0;
    const since = sinceAct(id, through);
    // As fast as the clip is meant to be, or faster if there is less time for it.
    const share = through < 1 ? through * contact : Math.max(contact + since / cfg(`animation.seconds.${clip}`), contact + (through - 1) * (1 - contact));
    if (share > RUNS_FROM && speed > STANDING && now.position.y < 0.05) return run(inHands ? 'carry' : 'run', speed, seconds);
    animator.seek(Math.min(1, share));
    animator.update(seconds, 0);
  }

  function animate(now: PlayerState, through: number | undefined, inHands: boolean, clock: Clock | null, seconds: number) {
    const { action, actionTime } = now;
    if (glide.speed > STANDING) doing = undefined;
    else if (now.move && through !== undefined) return goOnWithMove(now, now.move.id, through, inHands, seconds);
    if (doing) {
      // Over in the match, but her body is not back yet.
      const isOver = animator.current !== doing.clip || animator.share > (Math.hypot(now.velocity.x, now.velocity.z) > STANDING ? RUNS_FROM : 0.99);
      if (!isOver && !clips[doing.clip].loop && (action === 'run' || action === 'jump' || action === 'celebrate')) return animator.update(seconds);
      doing = undefined;
      hugs = false;
    }
    // Only now, so that whatever she does after a move still begins as something new.
    const started = action !== last.action || actionTime < last.actionTime;
    last = { action, actionTime };
    if (glide.speed > STANDING) return run('run', glide.speed, seconds);
    if (action === 'jump' && animator.current !== 'dive') return jump(inHands ? 'catch' : 'jump', now, started, seconds);

    // Caught standing up: the knees and arms give a little.
    const caught = inHands && !hadInHands && action === 'run';
    hadInHands = inHands;
    if (caught) animator.play('bob');
    const strike = action === 'pass' ? 'kick' : action;
    if (started && (strike === 'kick' || strike === 'flick' || strike === 'throw')) {
      animator.play(strike);
      // The simulation sends the ball off the moment the button is pressed, so the wind-up is already over.
      animator.seek(cfg(`animation.contact.${strike}`));
    } else if (started && (action === 'tackle' || action === 'stumble' || action === 'spread' || action === 'fooled')) animator.play(action);
    else if (started && action === 'touch') animator.play(inHands ? 'bob' : 'tap');
    else if (started && action === 'dive') {
      // To the left of whichever way they face, and x to the right-hand goal is a quarter turn.
      setMirror(now.velocity.x * Math.cos(now.facing) - now.velocity.z * Math.sin(now.facing) < 0);
      animator.play('dive');
      animator.seek(DIVE_FROM);
    }
    const speed = Math.hypot(now.velocity.x, now.velocity.z);
    const moving = speed > STANDING;
    // Moves with the whole body are seen to their end. Legs that are not running skate, so any other gives way to the
    // run as soon as it has been seen.
    const whole = action === 'tackle' || action === 'stumble' || action === 'dive' || action === 'spread' || action === 'fooled' || (animator.current === 'dive' && !animator.finished && !moving);
    dancing = !moving && (action === 'celebrate' || (dancing && clock?.phase === 'scored'));
    const seen = dancing ? false : (moving || inHands) && actionTime > cfg('animation.followThroughSeconds');
    if (!whole && !dancing && (action === 'run' || action === 'jump' || seen)) {
      setMirror(false);
      if (moving) return run(inHands ? 'carry' : 'run', speed, seconds);
      // The end of a kick or a landing looks better finished off.
      const isCatching = animator.current === 'bob' && !animator.finished;
      if ((inHands && !isCatching) || clips[animator.current].loop || animator.finished) animator.play(restingClip(now, inHands, clock));
    } else if (dancing) animator.play(dance(started && action === 'celebrate' && !isAgain));
    animator.update(seconds);
  }

  /** Brings both arms in or out until the hands touch a ball of the real size, whatever size she is. */
  function reachRoundBall(amount: number) {
    const { leftShoulder, rightShoulder, leftElbow, rightElbow } = model.joints;
    const { upperArm, forearm } = cfg('characters.proportions');
    const hand = (elbow: Object3D, out: Vector3) => elbow.localToWorld(out.set(0, -(forearm + 0.018) * height, 0));
    const measure = () => {
      model.root.updateWorldMatrix(true, true);
      return hand(leftElbow, left).distanceTo(hand(rightElbow, right));
    };
    const wanted = 2 * (cfg('game.ball.radius') + HAND * height * (1 - SINK));
    const tooFar = (measure() - wanted) / 2;
    const reach = (upperArm + forearm * Math.cos(leftElbow.rotation.x)) * height;
    const inwards = Math.asin(MathUtils.clamp(tooFar / reach, -1, 1)) * amount;
    leftShoulder.rotation.z -= inwards;
    rightShoulder.rotation.z += inwards;
    measure();
    grip.at.copy(left).add(right).multiplyScalar(0.5);
  }

  /** Where the middle of a ball is that touches her foot, her forehead or one hand. */
  function touching(part: 'foot' | 'head' | 'hand', out: Vector3): Vector3 {
    model.root.updateWorldMatrix(true, true);
    const { knee, headRadius, forearm } = cfg('characters.proportions');
    const radius = cfg('game.ball.radius');
    const { joints } = model;
    if (part === 'foot') return (mirror ? joints.leftKnee : joints.rightKnee).localToWorld(out.set(0, -(knee * height + radius), 0));
    if (part === 'hand') return (mirror ? joints.leftElbow : joints.rightElbow).localToWorld(out.set(0, -((forearm + 0.018 + HAND * (1 - SINK)) * height + radius), 0));
    const { headSize } = character.body;
    const far = headRadius * height + radius / headSize;
    return joints.head.localToWorld(out.set(0, headRadius * height + far * 0.5, far * 0.85));
  }

  /**
   * The simulation knows no arms and legs, and every body is different. So she is drawn a little away from where she is, just around the moment when
   * it counts, and foot, head or hand is really at the ball.
   */
  function meetBall(through: number, ball: Vec3 | undefined): void {
    const { touches } = clips[doing?.clip ?? 'idle'] as Clip;
    if (!doing || !touches) return;
    if (through < 1 && ball) (doing.meets ??= new Vector3()).set(ball.x, ball.y, ball.z);
    if (!doing.meets) return;
    let weight = through < 1 ? MathUtils.smoothstep(through, 0.4, 0.85) : 1 - MathUtils.smoothstep(sinceAct(doing.id, through), 0, REACH_BACK);
    const isCarried = touches === 'hand' || touches === 'hands';
    // Only a ball on its way up to the ring. One that she just holds goes where her hands are.
    if (isCarried) weight *= MathUtils.smoothstep(doing.meets.y - glide.at.y, 0.95, 1.25);
    if (weight <= 0) return;
    const { root } = model;
    shift.subVectors(doing.meets, isCarried ? grip.at : touching(touches, spot)).clampLength(0, MOST_REACH).multiplyScalar(weight);
    shift.y = Math.max(shift.y, -root.position.y);
    root.position.add(shift);
    grip.at.add(shift);
  }

  return {
    object,
    grip,
    /** Whether this body is between a place and the camera. */
    isInFrontOf(place: Vector3, camera: Camera): boolean {
      const feet = model.root.position;
      const [x, z] = [camera.position.x - place.x, camera.position.z - place.z];
      const share = ((feet.x - place.x) * x + (feet.z - place.z) * z) / (x * x + z * z);
      const y = MathUtils.lerp(place.y, camera.position.y, share);
      return share > 0 && Math.hypot(place.x + x * share - feet.x, place.z + z * share - feet.z) < WIDE * height && y > feet.y && y < feet.y + height;
    },
    draw(before: PlayerState, now: PlayerState, clock: Clock | null, share: number, seconds: number, { inHands, ball, meeting, shocked, superReady }: Around) {
      const { root } = model;
      const through = throughOf(before, now, share);
      glide.move(before.position, now.position, share, seconds);
      root.position.copy(glide.at);
      const turned = MathUtils.euclideanModulo(now.facing - before.facing + Math.PI, Math.PI * 2) - Math.PI;
      root.rotation.y = glide.speed > STANDING ? glide.heading : before.facing + turned * share;
      if (glide.speed > STANDING) dancing = false;
      toUs = MathUtils.clamp(toUs + (dancing ? seconds : -seconds) / TURN_SECONDS, 0, 1);
      const away = MathUtils.euclideanModulo(root.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
      root.rotation.y = away * (1 - MathUtils.smoothstep(toUs, 0, 1));

      grip.turnedAway = Math.max(0, -Math.cos(root.rotation.y));

      hugs = inHands && doing !== undefined && !(clips[doing.clip] as Clip).touches && !clips[doing.clip].loop;
      animate(now, through, inHands, clock, seconds);
      // A keeper in the air or on the ground with the ball has a head or a back over it, whichever way they face.
      if (animator.current === 'dive') grip.turnedAway = 1;
      // From close by, every piece of confetti in front of her would show as a spot in that colour. Nobody has to find her now.
      for (const [ink, material] of throughOthers) material.visible = ink === person?.color && !dancing;
      const lost = clock?.phase === 'over' && clock.winner !== null && clock.winner !== now.team;
      setFace(dancing ? 'laughing' : shocked && !now.move ? 'shocked' : FACES[now.action] ?? (now.charge > 0 ? 'determined' : lost ? 'fedUp' : clock?.phase === 'over' ? 'happy' : USUAL_FACE));
      grip.amount = MathUtils.clamp(grip.amount + (inHands ? seconds / GRIP_SECONDS : -seconds / (doing ? SMASH_SECONDS : GRIP_SECONDS)), 0, 1);
      if (grip.amount > 0) {
        // From both hands into the one that will do it.
        const single = doing && (clips[doing.clip] as Clip).touches === 'hand' ? MathUtils.smoothstep(doing.through, 0, 0.3) : 0;
        reachRoundBall(grip.amount * (1 - single));
        if (single > 0) grip.at.lerp(touching('hand', spot), single);
      }
      if (now.move && through !== undefined) meetBall(through, ball);

      const { move } = now;
      const seen = move && through !== undefined ? lookOf(move.id) : undefined;
      const calm = isCalm();
      const gold = move && isSuper(move.id) ? cfg('effects.superGold') : color;
      ghosts.draw(seen?.ghosts === true && !calm, gold, seconds);
      if (person) {
        const { target } = person;
        const to = (seen?.ring ? move?.to : undefined) ?? meeting;
        const { slideSeconds, fadeSeconds } = cfg('game.cues.meeting');
        if (to) {
          // Slides along when the place changes, unless there was nothing to see yet.
          const nearer = person.targetShare > 0 ? 1 - Math.exp(-seconds / slideSeconds) : 1;
          target.position.x += (to.x - target.position.x) * nearer;
          target.position.z += (to.z - target.position.z) * nearer;
          // Closes in as she gets there, or as the ball does.
          target.scale.setScalar(to === meeting ? 0.45 + 0.75 * Math.min(1.5, meeting.seconds) : 0.5 + 0.16 * Math.min(4, Math.hypot(to.x - glide.at.x, to.z - glide.at.z)));
        }
        person.targetShare = MathUtils.clamp(person.targetShare + (to ? seconds : -seconds) / fadeSeconds, 0, 1);
        target.visible = person.targetShare > 0;
        target.material.opacity = person.targetShare;
      }
      if (person) {
        const { ready, mark, energy } = person;
        person.readyShare = MathUtils.clamp(person.readyShare + (superReady ? seconds : -seconds) / 0.3, 0, 1);
        ready.visible = person.readyShare > 0;
        ready.position.setX(glide.at.x).setZ(glide.at.z);
        ready.material.opacity = person.readyShare;
        // Lands with a bounce.
        ready.scale.setScalar(cfg('game.cues.ring.radius') * (1.55 + Math.sin(person.readyShare * Math.PI) * 0.7));
        if (!calm) ready.rotation.y += seconds * 1.1;
        mark.position.setX(glide.at.x).setZ(glide.at.z);
        mark.scale.setScalar(cfg('game.cues.ring.radius'));
        energy.object.position.copy(mark.position).setY(0);
        energy.show(now.energy, now.sprinting, seconds);
      }
      square.visible = !person;
      square.position.setX(glide.at.x).setZ(glide.at.z);
      square.scale.setScalar(cfg('game.cues.square'));
    },
    /** After the balls, because what floats over her head makes way for them. */
    drawOverhead(charge: number, wider: number, balls: readonly Vector3[], watching: Watching, seconds: number) {
      const touches = doing ? (clips[doing.clip] as Clip).touches : undefined;
      const swings = doing !== undefined && doing.through > 0.35 && doing.through < 1.6 && (touches === 'foot' || touches === 'hand') && !isCalm();
      if (swings || limb.object.visible) {
        limb.draw(swings ? touching(touches === 'hand' ? 'hand' : 'foot', spot) : undefined, color, watching.camera, seconds);
      }
      person?.overhead.draw(head.copy(model.root.position).setY(model.root.position.y + height), charge, wider, balls, watching, seconds);
    },
    /** What they were in the middle of is over, because the next picture is of another moment. `again` is for one that has been seen already. */
    cut(again: boolean) {
      isAgain = again;
      doing = undefined;
      dancing = hugs = false;
      toUs = grip.amount = 0;
      if (person) person.overhead.object.visible = !again;
    },
    /** The top of their head, wherever they are drawn. */
    head: () => head.copy(model.root.position).setY(model.root.position.y + height),
    /** She let go of a shot at the best moment, or too late. */
    sayHow: (how: Timing) => person?.overhead.sayHow(how),
    /** A person goes on as this player, or as another one. */
    putOn,
    takeOff,
    /** What shows that a person plays this one, if somebody does. */
    marks: () => person,
    /** Where the feet are drawn. */
    feet: (): Readonly<Vector3> => glide.at,
    dispose() {
      model.dispose();
      for (const material of throughOthers.values()) material.dispose();
      ghosts.dispose();
      disposeAll(object);
    },
  };
}
export type PlayerView = ReturnType<typeof createPlayerView>;
